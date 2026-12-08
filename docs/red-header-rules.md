# 红头档案国标规则（GB/T 9704-2012 §7.2）

红头档案保存、列表展示和导出前使用同一套规则校验，接口为
`POST /api/resources/red-headers/validate`。

| 规则 | 级别 | 条款 | 字段 | 要求 |
|------|------|------|------|------|
| CHK-RH001 | P1 | 7.2.1 | copy_number | 份号为 6 位阿拉伯数字 |
| CHK-RH002 | P0 | 7.2.2 | secret_level | 密级只能是秘密、机密、绝密 |
| CHK-RH003 | P1 | 7.2.2 | secrecy_period | 填写保密期限时必须填写密级 |
| CHK-RH004 | P1 | 7.2.2 | secrecy_period | 保密期限格式为“数字+年/月” |
| CHK-RH005 | P1 | 7.2.3 | urgency | 公文紧急程度只能是特急、加急 |
| CHK-RH006 | P0 | 7.2.4 | org_name | 必须填写发文机关标志 |
| CHK-RH007 | P0 | 7.2.4 | header_color | 发文机关标志使用红色 |
| CHK-RH008 | P1 | 7.2.4 | font_family | 推荐使用小标宋体 |
| CHK-RH009 | P1 | 7.2.4 | org_top_mm | 上边缘距版心上边缘 35mm |
| CHK-RH010 | P1 | 7.2.5 | doc_number | 应填写发文字号 |
| CHK-RH011 | P0 | 7.2.5 | doc_number | 机关代字+〔年份〕+不编虚位的顺序号+号 |
| CHK-RH012 | P1 | 7.2.6 | signer | 上行文必须标注签发人 |
| CHK-RH013 | P0 | 7.2.7 | line_color | 分隔线为红色 |
| CHK-RH014 | P1 | 7.2.7 | line_gap_mm | 分隔线位于发文字号下 4mm |

导出渲染顺序：份号 → 密级和保密期限 → 紧急程度 → 发文机关标志 →
空二行 → 发文字号/签发人 → 红色分隔线；分隔线与版心等宽。
