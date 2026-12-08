# (c) 2026 Jose AI (https://www.linhut.cn)
# https://github.com/linhut/document-ai-assistant
# Licensed under the MIT License. See the LICENSE file for details.

"""
公文资源库 API：红头档案 + 印章档案。
"""

from __future__ import annotations

import base64
import re
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from config import APP_DATA_DIR
from core.rules.red_header import validate_red_header
from db.database import get_db
from db.models import RedHeaderProfile, RedHeaderSeal, Seal
from utils.logger import logger

router = APIRouter(prefix="/api/resources", tags=["resources"])

SEAL_DIR = APP_DATA_DIR / "seals"
SEAL_DIR.mkdir(parents=True, exist_ok=True)
_MAX_IMAGE_BYTES = 4 * 1024 * 1024


class RedHeaderIn(BaseModel):
    name: str
    org_name: str
    doc_number: str = ""
    signer: str = ""
    copy_number: str = ""
    secret_level: str = ""
    secrecy_period: str = ""
    urgency: str = ""
    header_color: str = "#E00000"
    font_family: str = "方正小标宋简体"
    font_size_pt: int = 30
    org_top_mm: int = 35
    line_color: str = "#E00000"
    line_thickness_pt: int = 2
    line_gap_mm: int = 4
    is_upward_document: bool = False
    is_default: bool = False
    notes: str = ""
    seal_ids: list[int] = Field(default_factory=list)


class SealIn(BaseModel):
    name: str
    category: str = "official"
    image_base64: str = ""
    width_mm: int = 40
    height_mm: int = 40
    offset_x_mm: int = 30
    offset_y_mm: int = 25
    page_number: int = 0
    apply_over_date: bool = True
    is_default: bool = False
    notes: str = ""


def _seal_image_data_url(seal: Seal) -> str:
    if not seal.image_path:
        return ""
    path = Path(seal.image_path)
    if not path.exists():
        return ""
    try:
        raw = base64.b64encode(path.read_bytes()).decode("ascii")
        return f"data:{seal.mime_type or 'image/png'};base64,{raw}"
    except Exception as e:
        logger.warning(f"Failed to read seal image {path}: {e}")
        return ""


def _save_seal_image(image_base64: str, old_path: str | None = None) -> tuple[str, str]:
    if not image_base64:
        raise HTTPException(status_code=400, detail="请上传印章图片")

    match = re.match(r"^data:image/(png|jpeg|jpg);base64,(.+)$", image_base64, re.DOTALL)
    if not match:
        raise HTTPException(status_code=400, detail="印章图片必须是 PNG/JPEG 的 base64 data URL")

    fmt = match.group(1)
    try:
        raw = base64.b64decode(match.group(2), validate=True)
    except Exception:
        raise HTTPException(status_code=400, detail="印章图片 base64 数据无效")

    if len(raw) > _MAX_IMAGE_BYTES:
        raise HTTPException(status_code=400, detail="印章图片不能超过 4MB")

    ext = ".jpg" if fmt in ("jpeg", "jpg") else ".png"
    mime = "image/jpeg" if ext == ".jpg" else "image/png"
    filename = f"{uuid.uuid4().hex}{ext}"
    path = SEAL_DIR / filename
    path.write_bytes(raw)
    try:
        path.chmod(0o600)
    except OSError:
        pass

    if old_path:
        old = Path(old_path)
        if old.exists() and old != path:
            try:
                old.unlink()
            except OSError:
                pass

    return str(path), mime


def _seal_payload(seal: Seal) -> dict:
    return {
        "id": seal.id,
        "name": seal.name,
        "category": seal.category,
        "image_base64": _seal_image_data_url(seal),
        "width_mm": seal.width_mm,
        "height_mm": seal.height_mm,
        "offset_x_mm": seal.offset_x_mm,
        "offset_y_mm": seal.offset_y_mm,
        "page_number": seal.page_number,
        "apply_over_date": seal.apply_over_date,
        "is_default": seal.is_default,
        "notes": seal.notes or "",
        "created_at": seal.created_at.isoformat() if seal.created_at else None,
        "updated_at": seal.updated_at.isoformat() if seal.updated_at else None,
    }


def _red_header_payload(profile: RedHeaderProfile) -> dict:
    return {
        "id": profile.id,
        "name": profile.name,
        "org_name": profile.org_name,
        "doc_number": profile.doc_number or "",
        "signer": profile.signer or "",
        "copy_number": profile.copy_number or "",
        "secret_level": profile.secret_level or "",
        "secrecy_period": profile.secrecy_period or "",
        "urgency": profile.urgency or "",
        "header_color": profile.header_color or "#E00000",
        "font_family": profile.font_family or "方正小标宋简体",
        "font_size_pt": profile.font_size_pt or 30,
        "org_top_mm": profile.org_top_mm or 35,
        "line_color": profile.line_color or "#E00000",
        "line_thickness_pt": profile.line_thickness_pt or 2,
        "line_gap_mm": profile.line_gap_mm or 4,
        "is_upward_document": bool(profile.is_upward_document),
        "is_default": profile.is_default,
        "notes": profile.notes or "",
        "seal_ids": [s.id for s in profile.seals],
        "seals": [_seal_payload(s) for s in profile.seals],
        "created_at": profile.created_at.isoformat() if profile.created_at else None,
        "updated_at": profile.updated_at.isoformat() if profile.updated_at else None,
        "validation": validate_red_header(profile),
    }


def _load_seals(db: Session, seal_ids: list[int]) -> list[Seal]:
    if not seal_ids:
        return []
    seals = db.query(Seal).filter(Seal.id.in_(seal_ids)).all()
    by_id = {s.id: s for s in seals}
    return [by_id[i] for i in seal_ids if i in by_id]


# ---------------------------------------------------------------------------
#  红头档案
# ---------------------------------------------------------------------------


@router.get("/red-headers")
async def list_red_headers(db: Session = Depends(get_db)):
    profiles = (
        db.query(RedHeaderProfile)
        .order_by(RedHeaderProfile.is_default.desc(), RedHeaderProfile.updated_at.desc())
        .all()
    )
    return {"items": [_red_header_payload(p) for p in profiles], "total": len(profiles)}


@router.get("/red-headers/{profile_id}")
async def get_red_header(profile_id: int, db: Session = Depends(get_db)):
    profile = db.query(RedHeaderProfile).filter(RedHeaderProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="红头档案不存在")
    return _red_header_payload(profile)


@router.post("/red-headers/validate")
async def validate_red_header_draft(body: RedHeaderIn):
    """校验尚未保存的红头档案草稿。"""
    return validate_red_header(body.model_dump())


@router.post("/red-headers")
async def create_red_header(body: RedHeaderIn, db: Session = Depends(get_db)):
    if not body.name.strip() or not body.org_name.strip():
        raise HTTPException(status_code=400, detail="档案名称和发文机关不能为空")

    profile = RedHeaderProfile(
        name=body.name.strip(),
        org_name=body.org_name.strip(),
        doc_number=body.doc_number.strip(),
        signer=body.signer.strip(),
        copy_number=body.copy_number.strip(),
        secret_level=body.secret_level.strip(),
        secrecy_period=body.secrecy_period.strip(),
        urgency=body.urgency.strip(),
        header_color=body.header_color,
        font_family=body.font_family,
        font_size_pt=body.font_size_pt,
        org_top_mm=body.org_top_mm,
        line_color=body.line_color,
        line_thickness_pt=body.line_thickness_pt,
        line_gap_mm=body.line_gap_mm,
        is_upward_document=body.is_upward_document,
        is_default=body.is_default,
        notes=body.notes.strip(),
        seals=_load_seals(db, body.seal_ids),
    )
    if body.is_default:
        db.query(RedHeaderProfile).update({RedHeaderProfile.is_default: False})
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return _red_header_payload(profile)


@router.put("/red-headers/{profile_id}")
async def update_red_header(profile_id: int, body: RedHeaderIn, db: Session = Depends(get_db)):
    profile = db.query(RedHeaderProfile).filter(RedHeaderProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="红头档案不存在")
    if not body.name.strip() or not body.org_name.strip():
        raise HTTPException(status_code=400, detail="档案名称和发文机关不能为空")

    profile.name = body.name.strip()
    profile.org_name = body.org_name.strip()
    profile.doc_number = body.doc_number.strip()
    profile.signer = body.signer.strip()
    profile.copy_number = body.copy_number.strip()
    profile.secret_level = body.secret_level.strip()
    profile.secrecy_period = body.secrecy_period.strip()
    profile.urgency = body.urgency.strip()
    profile.header_color = body.header_color
    profile.font_family = body.font_family
    profile.font_size_pt = body.font_size_pt
    profile.org_top_mm = body.org_top_mm
    profile.line_color = body.line_color
    profile.line_thickness_pt = body.line_thickness_pt
    profile.line_gap_mm = body.line_gap_mm
    profile.is_upward_document = body.is_upward_document
    profile.is_default = body.is_default
    profile.notes = body.notes.strip()
    profile.seals = _load_seals(db, body.seal_ids)

    if body.is_default:
        db.query(RedHeaderProfile).filter(RedHeaderProfile.id != profile_id).update(
            {RedHeaderProfile.is_default: False}
        )
    db.commit()
    db.refresh(profile)
    return _red_header_payload(profile)


@router.post("/red-headers/{profile_id}/default")
async def set_default_red_header(profile_id: int, db: Session = Depends(get_db)):
    profile = db.query(RedHeaderProfile).filter(RedHeaderProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="红头档案不存在")
    db.query(RedHeaderProfile).update({RedHeaderProfile.is_default: False})
    profile.is_default = True
    db.commit()
    return {"success": True}


@router.delete("/red-headers/{profile_id}")
async def delete_red_header(profile_id: int, db: Session = Depends(get_db)):
    profile = db.query(RedHeaderProfile).filter(RedHeaderProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="红头档案不存在")
    db.query(RedHeaderSeal).filter(RedHeaderSeal.red_header_id == profile_id).delete()
    db.delete(profile)
    db.commit()
    return {"success": True}


# ---------------------------------------------------------------------------
#  印章库
# ---------------------------------------------------------------------------


@router.get("/seals")
async def list_seals(db: Session = Depends(get_db)):
    seals = db.query(Seal).order_by(Seal.is_default.desc(), Seal.updated_at.desc()).all()
    return {"items": [_seal_payload(s) for s in seals], "total": len(seals)}


@router.post("/seals")
async def create_seal(body: SealIn, db: Session = Depends(get_db)):
    if not body.name.strip():
        raise HTTPException(status_code=400, detail="印章名称不能为空")
    image_path, mime = _save_seal_image(body.image_base64)
    seal = Seal(
        name=body.name.strip(),
        category=body.category,
        image_path=image_path,
        mime_type=mime,
        width_mm=body.width_mm,
        height_mm=body.height_mm,
        offset_x_mm=body.offset_x_mm,
        offset_y_mm=body.offset_y_mm,
        page_number=body.page_number,
        apply_over_date=body.apply_over_date,
        is_default=body.is_default,
        notes=body.notes.strip(),
    )
    if body.is_default:
        db.query(Seal).update({Seal.is_default: False})
    db.add(seal)
    db.commit()
    db.refresh(seal)
    return _seal_payload(seal)


@router.put("/seals/{seal_id}")
async def update_seal(seal_id: int, body: SealIn, db: Session = Depends(get_db)):
    seal = db.query(Seal).filter(Seal.id == seal_id).first()
    if not seal:
        raise HTTPException(status_code=404, detail="印章不存在")
    if not body.name.strip():
        raise HTTPException(status_code=400, detail="印章名称不能为空")

    if body.image_base64:
        seal.image_path, seal.mime_type = _save_seal_image(body.image_base64, seal.image_path)

    seal.name = body.name.strip()
    seal.category = body.category
    seal.width_mm = body.width_mm
    seal.height_mm = body.height_mm
    seal.offset_x_mm = body.offset_x_mm
    seal.offset_y_mm = body.offset_y_mm
    seal.page_number = body.page_number
    seal.apply_over_date = body.apply_over_date
    seal.is_default = body.is_default
    seal.notes = body.notes.strip()

    if body.is_default:
        db.query(Seal).filter(Seal.id != seal_id).update({Seal.is_default: False})
    db.commit()
    db.refresh(seal)
    return _seal_payload(seal)


@router.post("/seals/{seal_id}/default")
async def set_default_seal(seal_id: int, db: Session = Depends(get_db)):
    seal = db.query(Seal).filter(Seal.id == seal_id).first()
    if not seal:
        raise HTTPException(status_code=404, detail="印章不存在")
    db.query(Seal).update({Seal.is_default: False})
    seal.is_default = True
    db.commit()
    return {"success": True}


@router.delete("/seals/{seal_id}")
async def delete_seal(seal_id: int, db: Session = Depends(get_db)):
    seal = db.query(Seal).filter(Seal.id == seal_id).first()
    if not seal:
        raise HTTPException(status_code=404, detail="印章不存在")

    db.query(RedHeaderSeal).filter(RedHeaderSeal.seal_id == seal_id).delete()
    if seal.image_path:
        path = Path(seal.image_path)
        if path.exists():
            try:
                path.unlink()
            except OSError:
                pass
    db.delete(seal)
    db.commit()
    return {"success": True}
