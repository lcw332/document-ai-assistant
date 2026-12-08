# (c) 2026 Jose AI (https://www.linhut.cn)
# https://github.com/linhut/document-ai-assistant
# Licensed under the MIT License. See the LICENSE file for details.

"""文档优化历史 API。"""

from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from db.database import get_db
from services import document_service as doc_svc
from services import version_service as version_svc

router = APIRouter(prefix="/api/documents/{doc_id}/versions", tags=["versions"])


def _get_doc(db: Session, doc_id: int):
    doc = doc_svc.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")
    return doc


@router.get("")
async def list_document_versions(doc_id: int, db: Session = Depends(get_db)):
    doc = _get_doc(db, doc_id)
    return {"items": version_svc.list_versions(db, doc)}


@router.get("/{version_id}/download")
async def download_document_version(doc_id: int, version_id: int, db: Session = Depends(get_db)):
    doc = _get_doc(db, doc_id)
    if version_id == 0:
        path = Path(doc.file_path)
        filename = doc.filename
    else:
        version = version_svc.get_version(db, doc_id, version_id)
        if not version:
            raise HTTPException(status_code=404, detail="版本不存在")
        path = Path(version.file_path)
        filename = f"{Path(doc.filename).stem}_v{version.version}.docx"

    if not path.exists():
        raise HTTPException(status_code=404, detail="版本文件不存在")
    return FileResponse(
        path=str(path),
        filename=filename,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )


@router.post("/{version_id}/restore")
async def restore_document_version(doc_id: int, version_id: int, db: Session = Depends(get_db)):
    doc = _get_doc(db, doc_id)
    if version_id == 0:
        version = None
    else:
        version = version_svc.get_version(db, doc_id, version_id)
        if not version:
            raise HTTPException(status_code=404, detail="版本不存在")

    try:
        new_version = version_svc.restore_version(db, doc, version)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"恢复版本失败: {e}")

    return {
        "success": True,
        "version_id": new_version.id,
        "version": new_version.version,
        "message": f"已恢复并生成 v{new_version.version}",
    }


@router.delete("/{version_id}")
async def delete_document_version(doc_id: int, version_id: int, db: Session = Depends(get_db)):
    _get_doc(db, doc_id)
    if version_id == 0:
        raise HTTPException(status_code=400, detail="原件不可删除")
    version = version_svc.get_version(db, doc_id, version_id)
    if not version:
        raise HTTPException(status_code=404, detail="版本不存在")
    version_svc.delete_version(db, doc_id, version)
    return {"success": True}
