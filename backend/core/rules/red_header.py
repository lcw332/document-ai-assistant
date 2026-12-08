# (c) 2026 Jose AI (https://www.linhut.cn)
# https://github.com/linhut/document-ai-assistant
# Licensed under the MIT License. See the LICENSE file for details.

"""
红头档案规则校验（GB/T 9704-2012 §7.2 版头）。

规则只校验“红头档案配置”，不解析 docx；用于档案保存、列表展示和导出前检查。
"""

from __future__ import annotations

import re
from typing import Any

_SECRET_LEVELS = {"秘密", "机密", "绝密"}
_URGENCIES = {"特急", "加急"}
_DOC_NUMBER_RE = re.compile(r"^[\u4e00-\u9fa5A-Za-z]+〔\d{4}〕\d+号$")
_SECRECY_PERIOD_RE = re.compile(r"^\d+\s*(年|月)$")


def _get(profile: Any, key: str, default: Any = "") -> Any:
    if isinstance(profile, dict):
        return profile.get(key, default)
    return getattr(profile, key, default)


def _is_red(value: str) -> bool:
    """判断颜色是否为红色系（允许 #E00000 / #FF0000 等）。"""
    raw = (value or "").strip().lstrip("#")
    if len(raw) != 6:
        return False
    try:
        r, g, b = int(raw[0:2], 16), int(raw[2:4], 16), int(raw[4:6], 16)
    except ValueError:
        return False
    return r >= 150 and g <= 100 and b <= 100


def _issue(
    rule_id: str,
    severity: str,
    field: str,
    message: str,
    standard_ref: str,
    suggested_fix: str = "",
) -> dict:
    return {
        "rule_id": rule_id,
        "severity": severity,
        "field": field,
        "message": message,
        "standard_ref": standard_ref,
        "suggested_fix": suggested_fix,
    }


def normalize_doc_number(value: str) -> str:
    """尽量把发文字号规范为“机关代字〔年份〕顺序号号”。"""
    text = (value or "").strip()
    text = text.replace("[", "〔").replace("]", "〕").replace("(", "〔").replace(")", "〕")
    m = re.match(r"^([\u4e00-\u9fa5A-Za-z]+)〔(\d{4})〕0*(\d+)号$", text)
    if m:
        return f"{m.group(1)}〔{m.group(2)}〕{int(m.group(3))}号"
    return text


def validate_red_header(profile: Any) -> dict:
    """校验红头档案配置，返回 {compliant, issues}。"""
    issues: list[dict] = []

    org_name = str(_get(profile, "org_name", "") or "").strip()
    doc_number = str(_get(profile, "doc_number", "") or "").strip()
    copy_number = str(_get(profile, "copy_number", "") or "").strip()
    secret_level = str(_get(profile, "secret_level", "") or "").strip()
    secrecy_period = str(_get(profile, "secrecy_period", "") or "").strip()
    urgency = str(_get(profile, "urgency", "") or "").strip()
    signer = str(_get(profile, "signer", "") or "").strip()
    header_color = str(_get(profile, "header_color", "") or "").strip()
    font_family = str(_get(profile, "font_family", "") or "").strip()
    line_color = str(_get(profile, "line_color", "") or "").strip()
    org_top_mm = int(_get(profile, "org_top_mm", 35) or 0)
    line_gap_mm = int(_get(profile, "line_gap_mm", 4) or 0)
    is_upward = bool(_get(profile, "is_upward_document", False))

    # 7.2.1 份号
    if copy_number and not re.fullmatch(r"\d{6}", copy_number):
        issues.append(
            _issue(
                "CHK-RH001",
                "P1",
                "copy_number",
                "份号应为6位阿拉伯数字，顶格编排在版心左上角第一行",
                "7.2.1",
                "000001",
            )
        )

    # 7.2.2 密级和保密期限
    if secret_level and secret_level not in _SECRET_LEVELS:
        issues.append(
            _issue(
                "CHK-RH002",
                "P0",
                "secret_level",
                "密级只能是“秘密、机密、绝密”之一",
                "7.2.2",
                "秘密",
            )
        )
    if secrecy_period:
        if not secret_level:
            issues.append(
                _issue(
                    "CHK-RH003",
                    "P1",
                    "secrecy_period",
                    "填写保密期限时必须同时填写密级",
                    "7.2.2",
                    "秘密★1年",
                )
            )
        if not _SECRECY_PERIOD_RE.fullmatch(secrecy_period):
            issues.append(
                _issue(
                    "CHK-RH004",
                    "P1",
                    "secrecy_period",
                    "保密期限格式应为“数字+年/月”，如“1年”“6个月”",
                    "7.2.2",
                    "1年",
                )
            )

    # 7.2.3 紧急程度
    if urgency and urgency not in _URGENCIES:
        issues.append(
            _issue(
                "CHK-RH005",
                "P1",
                "urgency",
                "公文紧急程度只能标注“特急”或“加急”",
                "7.2.3",
                "特急",
            )
        )

    # 7.2.4 发文机关标志
    if not org_name:
        issues.append(
            _issue("CHK-RH006", "P0", "org_name", "必须填写发文机关标志", "7.2.4")
        )
    if header_color and not _is_red(header_color):
        issues.append(
            _issue(
                "CHK-RH007",
                "P0",
                "header_color",
                "发文机关标志应使用红色",
                "7.2.4",
                "#E00000",
            )
        )
    if font_family and "小标宋" not in font_family:
        issues.append(
            _issue(
                "CHK-RH008",
                "P1",
                "font_family",
                "发文机关标志推荐使用小标宋体字",
                "7.2.4",
                "方正小标宋简体",
            )
        )
    if org_top_mm != 35:
        issues.append(
            _issue(
                "CHK-RH009",
                "P1",
                "org_top_mm",
                "发文机关标志上边缘至版心上边缘应为35mm",
                "7.2.4",
                "35",
            )
        )

    # 7.2.5 发文字号
    if not doc_number:
        issues.append(
            _issue("CHK-RH010", "P1", "doc_number", "应填写发文字号", "7.2.5", "X政发〔2026〕1号")
        )
    elif not _DOC_NUMBER_RE.fullmatch(doc_number):
        issues.append(
            _issue(
                "CHK-RH011",
                "P0",
                "doc_number",
                "发文字号应由机关代字、年份、发文顺序号组成，年份用六角括号〔〕，顺序号不编虚位",
                "7.2.5",
                normalize_doc_number(doc_number) or "X政发〔2026〕1号",
            )
        )

    # 7.2.6 签发人（上行文必须标注）
    if is_upward and not signer:
        issues.append(
            _issue(
                "CHK-RH012",
                "P1",
                "signer",
                "上行文应标注签发人，且发文字号与签发人姓名同一行",
                "7.2.6",
                "张三",
            )
        )

    # 7.2.7 版头中的分隔线
    if line_color and not _is_red(line_color):
        issues.append(
            _issue(
                "CHK-RH013",
                "P0",
                "line_color",
                "版头分隔线应为红色",
                "7.2.7",
                "#E00000",
            )
        )
    if line_gap_mm != 4:
        issues.append(
            _issue(
                "CHK-RH014",
                "P1",
                "line_gap_mm",
                "红色分隔线应位于发文字号之下4mm处",
                "7.2.7",
                "4",
            )
        )

    return {"compliant": len(issues) == 0, "issues": issues}
