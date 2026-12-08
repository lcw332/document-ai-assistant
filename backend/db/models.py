# (c) 2026 Jose AI (https://www.linhut.cn)
# https://github.com/linhut/document-ai-assistant
# Licensed under the MIT License. See the LICENSE file for details.

"""
SQLAlchemy ORM models for the application database.
"""

from datetime import datetime, timezone

from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from db.database import Base


def _utcnow():
    """Return current UTC time (replaces deprecated datetime.utcnow)."""
    return datetime.now(timezone.utc)


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, autoincrement=True)
    filename = Column(String(512), nullable=False)
    file_path = Column(String(1024), nullable=False)
    file_hash = Column(String(64), nullable=False)
    document_type = Column(String(64), nullable=True)
    status = Column(String(32), default="uploaded")
    page_count = Column(Integer, default=0)
    paragraph_count = Column(Integer, default=0)
    optimized_path = Column(String(1024), nullable=True)
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    versions = relationship("DocumentVersion", back_populates="document", cascade="all, delete-orphan")
    check_results = relationship("CheckResult", back_populates="document", cascade="all, delete-orphan")


class DocumentVersion(Base):
    __tablename__ = "document_versions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=False)
    version = Column(Integer, nullable=False, default=1)
    file_path = Column(String(1024), nullable=False)
    change_summary = Column(Text, nullable=True)
    created_at = Column(DateTime, default=_utcnow)

    document = relationship("Document", back_populates="versions")


class CheckResult(Base):
    __tablename__ = "check_results"

    id = Column(Integer, primary_key=True, autoincrement=True)
    document_id = Column(Integer, ForeignKey("documents.id"), nullable=False)
    check_type = Column(String(32), nullable=False)
    severity = Column(String(8), nullable=False)
    rule_id = Column(String(32), nullable=True)
    location = Column(String(256), nullable=True)
    original_text = Column(Text, nullable=True)
    suggested_fix = Column(Text, nullable=True)
    reason = Column(Text, nullable=True)
    standard_ref = Column(String(64), nullable=True)
    status = Column(String(16), default="pending")
    created_at = Column(DateTime, default=_utcnow)

    document = relationship("Document", back_populates="check_results")


class AIConfig(Base):
    __tablename__ = "ai_config"

    id = Column(Integer, primary_key=True, autoincrement=True)
    provider = Column(String(64), nullable=False)
    api_key_encrypted = Column(Text, nullable=True)
    base_url = Column(String(512), nullable=True)
    model = Column(String(128), nullable=True)
    extra_params = Column(Text, nullable=True)
    is_active = Column(Boolean, default=False)
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)


class Seal(Base):
    """印章档案：可被红头档案引用，也可独立用于盖章。"""

    __tablename__ = "seals"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(128), nullable=False)
    category = Column(String(32), nullable=False, default="official")
    image_path = Column(String(1024), nullable=True)
    mime_type = Column(String(64), nullable=True, default="image/png")
    width_mm = Column(Integer, default=40)
    height_mm = Column(Integer, default=40)
    offset_x_mm = Column(Integer, default=30)
    offset_y_mm = Column(Integer, default=25)
    page_number = Column(Integer, default=0)
    apply_over_date = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    red_headers = relationship(
        "RedHeaderProfile",
        secondary="red_header_seals",
        back_populates="seals",
    )


class RedHeaderProfile(Base):
    """红头档案：发文机关标志、发文字号、版头样式等可复用配置。"""

    __tablename__ = "red_header_profiles"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(128), nullable=False)
    org_name = Column(String(256), nullable=False)
    doc_number = Column(String(128), nullable=True)
    signer = Column(String(64), nullable=True)
    copy_number = Column(String(32), nullable=True)
    secret_level = Column(String(32), nullable=True)
    secrecy_period = Column(String(64), nullable=True)
    urgency = Column(String(32), nullable=True)
    header_color = Column(String(16), default="#E00000")
    font_family = Column(String(128), default="方正小标宋简体")
    font_size_pt = Column(Integer, default=30)
    org_top_mm = Column(Integer, default=35)
    line_color = Column(String(16), default="#E00000")
    line_thickness_pt = Column(Integer, default=2)
    line_gap_mm = Column(Integer, default=4)
    is_upward_document = Column(Boolean, default=False)
    is_default = Column(Boolean, default=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    seals = relationship(
        "Seal",
        secondary="red_header_seals",
        back_populates="red_headers",
    )


class RedHeaderSeal(Base):
    """红头档案与印章的关联表（联合发文可关联多枚）。"""

    __tablename__ = "red_header_seals"

    red_header_id = Column(Integer, ForeignKey("red_header_profiles.id"), primary_key=True)
    seal_id = Column(Integer, ForeignKey("seals.id"), primary_key=True)
    sort_order = Column(Integer, default=0)


class Rule(Base):
    __tablename__ = "rules"

    id = Column(Integer, primary_key=True, autoincrement=True)
    rule_key = Column(String(64), nullable=False, unique=True)
    name = Column(String(256), nullable=False)
    document_type = Column(String(64), nullable=True)
    source_type = Column(String(16), nullable=False, default="official")
    owner = Column(String(128), nullable=True)
    severity = Column(String(8), nullable=True)
    rule_content = Column(Text, nullable=True)
    rule_version = Column(Integer, nullable=False, default=1)
    is_enabled = Column(Boolean, default=True)
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)
