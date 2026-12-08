# (c) 2026 Jose AI (https://www.linhut.cn)
# https://github.com/linhut/document-ai-assistant
# Licensed under the MIT License. See the LICENSE file for details.

"""文档优化版本快照。"""

from __future__ import annotations

import shutil
import uuid
from pathlib import Path

from sqlalchemy.orm import Session

from config import OUTPUT_DIR
from db.models import Document, DocumentVersion
from utils.logger import logger

VERSIONS_DIR = OUTPUT_DIR / "versions"


def _doc_version_dir(doc_id: int) -> Path:
    path = VERSIONS_DIR / f"doc{doc_id}"
    path.mkdir(parents=True, exist_ok=True)
    return path


def record_version(
    db: Session,
    doc: Document,
    source_path: str | Path,
    change_summary: str,
) -> DocumentVersion:
    """把当前生成的文件保存为不可变版本快照。"""
    source = Path(source_path)
    if not source.exists():
        raise FileNotFoundError(f"版本源文件不存在: {source}")

    latest = (
        db.query(DocumentVersion)
        .filter(DocumentVersion.document_id == doc.id)
        .order_by(DocumentVersion.version.desc())
        .first()
    )
    next_no = (latest.version + 1) if latest else 1
    dest = _doc_version_dir(doc.id) / f"v{next_no}_{uuid.uuid4().hex[:8]}.docx"
    shutil.copy2(source, dest)

    version = DocumentVersion(
        document_id=doc.id,
        version=next_no,
        file_path=str(dest),
        change_summary=change_summary,
    )
    # 最新版本即当前工作文档，保证历史列表能准确标记“当前”
    doc.optimized_path = str(dest)
    db.add(version)
    db.flush()
    logger.info(f"Recorded document version: doc={doc.id}, v{next_no}, {dest}")
    return version


def _version_payload(version: DocumentVersion, current_path: str | None) -> dict:
    path = Path(version.file_path)
    return {
        "id": version.id,
        "version": version.version,
        "change_summary": version.change_summary or "",
        "created_at": version.created_at.isoformat() if version.created_at else None,
        "size": path.stat().st_size if path.exists() else 0,
        "is_current": bool(current_path and path == Path(current_path)),
    }


def list_versions(db: Session, doc: Document) -> list[dict]:
    """返回原件（version=0）和所有优化版本，按时间倒序。"""
    original = Path(doc.file_path)
    items: list[dict] = [
        {
            "id": 0,
            "version": 0,
            "change_summary": "上传原件",
            "created_at": doc.created_at.isoformat() if doc.created_at else None,
            "size": original.stat().st_size if original.exists() else 0,
            "is_current": (not doc.optimized_path) or bool(Path(doc.optimized_path) == original),
        }
    ]
    rows = (
        db.query(DocumentVersion)
        .filter(DocumentVersion.document_id == doc.id)
        .order_by(DocumentVersion.version.desc())
        .all()
    )
    # 兼容升级前已生成优化文档、但还没有版本记录的数据：补录为 v1
    if not rows and doc.optimized_path and Path(doc.optimized_path).exists():
        try:
            record_version(db, doc, doc.optimized_path, "当前优化文档")
            db.commit()
            rows = (
                db.query(DocumentVersion)
                .filter(DocumentVersion.document_id == doc.id)
                .order_by(DocumentVersion.version.desc())
                .all()
            )
        except Exception as e:
            db.rollback()
            logger.warning(f"Failed to backfill version for doc {doc.id}: {e}")
    items.extend(_version_payload(v, doc.optimized_path) for v in rows)
    return items


def get_version(db: Session, doc_id: int, version_id: int) -> DocumentVersion | None:
    return (
        db.query(DocumentVersion)
        .filter(
            DocumentVersion.document_id == doc_id,
            DocumentVersion.id == version_id,
        )
        .first()
    )


def restore_version(db: Session, doc: Document, version: DocumentVersion | None) -> DocumentVersion:
    """把指定版本恢复为当前工作文档，并记录一个新的“恢复”版本。"""
    if version is None:
        source = Path(doc.file_path)
        label = "原件"
    else:
        source = Path(version.file_path)
        label = f"v{version.version}"

    if not source.exists():
        raise FileNotFoundError(f"版本文件不存在: {source}")

    out_name = f"{Path(doc.filename).stem}_doc{doc.id}_restored.docx"
    out_path = OUTPUT_DIR / out_name
    shutil.copy2(source, out_path)

    doc.status = "optimized"
    doc.optimized_path = str(out_path)
    new_version = record_version(db, doc, out_path, f"恢复自{label}")
    try:
        out_path.unlink()
    except OSError:
        pass
    db.commit()
    db.refresh(new_version)
    return new_version


def delete_version(db: Session, doc_id: int, version: DocumentVersion) -> None:
    path = Path(version.file_path)
    if path.exists():
        try:
            path.unlink()
        except OSError:
            pass
    db.delete(version)
    db.commit()
