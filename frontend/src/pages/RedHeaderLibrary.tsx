// (c) 2026 Jose AI (https://www.linhut.cn)
// https://github.com/linhut/document-ai-assistant
// Licensed under the MIT License. See the LICENSE file for details.

/**
 * RedHeaderLibrary - 红头档案库
 * 管理发文机关标志、发文字号、签发人、密级、紧急程度和默认印章。
 */
import { useEffect, useState } from 'react';
import { Landmark, Loader2, Plus, Star, Stamp, Trash2 } from 'lucide-react';
import PageHeader from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import {
  createRedHeader,
  deleteRedHeader,
  listRedHeaders,
  listSeals,
  setDefaultRedHeader,
  updateRedHeader,
  validateRedHeader,
  type RedHeaderInput,
  type RedHeaderProfile,
  type RedHeaderValidation,
  type Seal,
} from '@/api/resources';

const EMPTY_FORM: RedHeaderInput = {
  name: '',
  org_name: '',
  doc_number: '',
  signer: '',
  copy_number: '',
  secret_level: '',
  secrecy_period: '',
  urgency: '',
  header_color: '#E00000',
  font_family: '方正小标宋简体',
  font_size_pt: 30,
  org_top_mm: 35,
  line_color: '#E00000',
  line_thickness_pt: 2,
  line_gap_mm: 4,
  is_upward_document: false,
  is_default: false,
  notes: '',
  seal_ids: [],
};

const SECRET_LEVELS = ['秘密', '机密', '绝密'];
const URGENCIES = ['特急', '加急'];

function errorMessage(error: unknown, fallback: string) {
  const data = (error as { response?: { data?: { detail?: string } } })?.response?.data;
  return data?.detail || fallback;
}

function HeaderPreview({ form, compact = false }: { form: RedHeaderInput; compact?: boolean }) {
  return (
    <div className={`rounded-xl border border-primary-100 bg-white ${compact ? 'p-4' : 'p-6'}`}>
      <div className="mb-3 flex items-center justify-between text-[11px] text-primary-400">
        <span>密级：{form.secret_level || '无'}</span>
        <span>紧急程度：{form.urgency || '无'}</span>
      </div>
      <p
        className={`text-center font-semibold leading-tight ${compact ? 'text-xl' : 'text-3xl'}`}
        style={{ color: form.header_color, fontFamily: form.font_family }}
      >
        {form.org_name || '发文机关标志'}
      </p>
      <div className="mt-6 flex items-center justify-between text-sm text-primary-700">
        <span>{form.doc_number || '国办发〔2026〕1号'}</span>
        {form.signer && <span>签发人：{form.signer}</span>}
      </div>
      <div
        className="mt-2"
        style={{ borderBottom: `${Math.max(1, form.line_thickness_pt)}px solid ${form.line_color}` }}
      />
    </div>
  );
}

export default function RedHeaderLibrary() {
  const { success, error: showError, confirm } = useToast();
  const [profiles, setProfiles] = useState<RedHeaderProfile[]>([]);
  const [seals, setSeals] = useState<Seal[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<RedHeaderProfile | null>(null);
  const [form, setForm] = useState<RedHeaderInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [draftValidation, setDraftValidation] = useState<RedHeaderValidation | null>(null);
  const [validating, setValidating] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([listRedHeaders(), listSeals()])
      .then(([headers, sealResult]) => {
        setProfiles(headers.items);
        setSeals(sealResult.items);
      })
      .catch(e => showError('加载失败', errorMessage(e, '无法读取公文资源库')))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDraftValidation(null);
    setDialogOpen(true);
  };

  const openEdit = (profile: RedHeaderProfile) => {
    setEditing(profile);
    setForm({
      name: profile.name,
      org_name: profile.org_name,
      doc_number: profile.doc_number,
      signer: profile.signer,
      copy_number: profile.copy_number,
      secret_level: profile.secret_level,
      secrecy_period: profile.secrecy_period,
      urgency: profile.urgency,
      header_color: profile.header_color,
      font_family: profile.font_family,
      font_size_pt: profile.font_size_pt,
      org_top_mm: profile.org_top_mm,
      line_color: profile.line_color,
      line_thickness_pt: profile.line_thickness_pt,
      line_gap_mm: profile.line_gap_mm,
      is_upward_document: profile.is_upward_document,
      is_default: profile.is_default,
      notes: profile.notes,
      seal_ids: profile.seal_ids,
    });
    setDraftValidation(profile.validation);
    setDialogOpen(true);
  };

  const toggleSeal = (id: number) => {
    setForm(prev => ({
      ...prev,
      seal_ids: prev.seal_ids.includes(id)
        ? prev.seal_ids.filter(x => x !== id)
        : [...prev.seal_ids, id],
    }));
  };

  const save = async () => {
    if (!form.name.trim() || !form.org_name.trim()) {
      showError('提示', '请填写档案名称和发文机关');
      return;
    }
    setSaving(true);
    try {
      let saved: RedHeaderProfile;
      if (editing) {
        saved = await updateRedHeader(editing.id, form);
        success('已保存', '红头档案已更新');
      } else {
        saved = await createRedHeader(form);
        success('已创建', '红头档案已加入资源库');
      }
      if (!saved.validation.compliant) {
        setTimeout(() => showError('标准校验未通过', `还有 ${saved.validation.issues.length} 项需修正`), 300);
      }
      setDialogOpen(false);
      load();
    } catch (e) {
      showError('保存失败', errorMessage(e, '请检查填写内容'));
    } finally {
      setSaving(false);
    }
  };

  const runValidation = async () => {
    setValidating(true);
    try {
      setDraftValidation(await validateRedHeader(form));
    } catch (e) {
      showError('校验失败', errorMessage(e, '请稍后重试'));
    } finally {
      setValidating(false);
    }
  };

  const makeDefault = async (profile: RedHeaderProfile) => {
    try {
      await setDefaultRedHeader(profile.id);
      success('已设为默认', profile.name);
      load();
    } catch (e) {
      showError('操作失败', errorMessage(e, '请稍后重试'));
    }
  };

  const remove = async (profile: RedHeaderProfile) => {
    if (!await confirm('删除红头档案', `确认删除「${profile.name}」？`)) return;
    try {
      await deleteRedHeader(profile.id);
      success('已删除', profile.name);
      load();
    } catch (e) {
      showError('删除失败', errorMessage(e, '请稍后重试'));
    }
  };

  return (
    <div className="w-full min-h-full bg-primary-50">
      <PageHeader
        title="红头档案"
        description="按发文机关管理红头版式，导出公文时可一键套用并关联印章。"
        actions={<Button onClick={openCreate}><Plus className="mr-1 h-4 w-4" />新增红头</Button>}
      />

      <div className="p-4 md:p-6 lg:p-8">
        {loading ? (
          <div className="flex h-60 items-center justify-center text-primary-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />加载中
          </div>
        ) : profiles.length === 0 ? (
          <Card className="border-dashed border-primary-200">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <Landmark className="mb-4 h-14 w-14 text-primary-200" />
              <p className="text-base font-medium text-primary-800">还没有红头档案</p>
              <p className="mt-1 max-w-md text-sm text-primary-500">
                新建一份机关红头档案，保存发文机关标志、发文字号和默认印章，后续导出可直接套用。
              </p>
              <Button className="mt-5" onClick={openCreate}><Plus className="mr-1 h-4 w-4" />新建红头档案</Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {profiles.map(profile => (
              <Card key={profile.id} className="border-primary-200 transition-shadow hover:shadow-md">
                <CardContent className="p-5">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-primary-900">{profile.name}</h3>
                        {profile.is_default && <Badge className="bg-status-success-bg text-status-success">默认</Badge>}
                        {profile.secret_level && <Badge className="bg-severity-p0-bg text-severity-p0">{profile.secret_level}</Badge>}
                        {profile.urgency && <Badge className="bg-severity-p1-bg text-severity-p1">{profile.urgency}</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-primary-500">
                        {profile.font_family} · {profile.font_size_pt}pt · {profile.line_thickness_pt}pt 红线
                      </p>
                    </div>
                  </div>

                  <HeaderPreview
                    compact
                    form={{
                      ...EMPTY_FORM,
                      org_name: profile.org_name,
                      doc_number: profile.doc_number,
                      signer: profile.signer,
                      secret_level: profile.secret_level,
                      urgency: profile.urgency,
                      header_color: profile.header_color,
                      font_family: profile.font_family,
                      line_color: profile.line_color,
                      line_thickness_pt: profile.line_thickness_pt,
                    }}
                  />

                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-xs text-primary-500">关联印章</span>
                    {profile.seals.length === 0 ? (
                      <span className="text-xs text-primary-400">未关联</span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {profile.seals.map(seal => (
                          <span key={seal.id} className="flex items-center gap-1 rounded-full bg-primary-50 px-2 py-0.5 text-[11px] text-primary-600">
                            {seal.image_base64
                              ? <img src={seal.image_base64} alt="" className="h-4 w-4 object-contain" />
                              : <Stamp className="h-3 w-3" />}
                            {seal.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-2">
                    {profile.validation.compliant ? (
                      <span className="text-[11px] text-status-success">GB/T 9704 §7.2 校验通过</span>
                    ) : (
                      <div className="rounded-lg bg-severity-p0-bg/50 px-2 py-1.5 text-[11px] text-severity-p0">
                        标准校验：{profile.validation.issues.length} 项待修正
                        <span className="ml-1 text-primary-500">
                          ({profile.validation.issues.slice(0, 2).map(i => i.rule_id).join('、')}
                          {profile.validation.issues.length > 2 ? ' 等' : ''})
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-1 border-t border-primary-50 pt-3">
                    {!profile.is_default && (
                      <Button variant="ghost" size="sm" onClick={() => makeDefault(profile)}>
                        <Star className="mr-1 h-3.5 w-3.5" />设为默认
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => openEdit(profile)}>编辑</Button>
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => remove(profile)}>
                      <Trash2 className="h-3.5 w-3.5" />删除
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? '编辑红头档案' : '新增红头档案'}</DialogTitle>
          </DialogHeader>

          <div className="grid gap-5 lg:grid-cols-[1fr,1.2fr]">
            <div className="space-y-3">
              <HeaderPreview form={form} />
              <div>
                <label className="mb-1 block text-xs font-medium text-primary-700">档案名称</label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="XX市人民政府红头" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-primary-700">发文机关标志</label>
                <Input value={form.org_name} onChange={e => setForm({ ...form, org_name: e.target.value })} placeholder="XX市人民政府文件" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">发文字号</label>
                  <Input value={form.doc_number} onChange={e => setForm({ ...form, doc_number: e.target.value })} placeholder="X政发〔2026〕1号" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">签发人</label>
                  <Input value={form.signer} onChange={e => setForm({ ...form, signer: e.target.value })} placeholder="仅上行文填写" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm text-primary-700">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={form.is_upward_document} onChange={e => setForm({ ...form, is_upward_document: e.target.checked })} />
                  上行文（需签发人）
                </label>
                <span className="text-[11px] text-primary-400">发文字号与签发人姓名同一行</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">密级</label>
                  <Select value={form.secret_level || 'none'} onValueChange={v => setForm({ ...form, secret_level: v === 'none' ? '' : v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">无</SelectItem>
                      {SECRET_LEVELS.map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">紧急程度</label>
                  <Select value={form.urgency || 'none'} onValueChange={v => setForm({ ...form, urgency: v === 'none' ? '' : v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">无</SelectItem>
                      {URGENCIES.map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">份号（可选）</label>
                  <Input value={form.copy_number} onChange={e => setForm({ ...form, copy_number: e.target.value })} placeholder="000001" maxLength={6} />
                  <p className="mt-1 text-[10px] text-primary-400">6位阿拉伯数字，版心左上角第一行</p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">保密期限</label>
                  <Input value={form.secrecy_period} onChange={e => setForm({ ...form, secrecy_period: e.target.value })} placeholder="1年 / 6个月" disabled={!form.secret_level} />
                  <p className="mt-1 text-[10px] text-primary-400">显示为「密级★保密期限」</p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">机关标志字体</label>
                  <Input value={form.font_family} onChange={e => setForm({ ...form, font_family: e.target.value })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">字号（pt）</label>
                  <Input type="number" min={20} max={48} value={form.font_size_pt} onChange={e => setForm({ ...form, font_size_pt: parseInt(e.target.value) || 30 })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">标志颜色</label>
                  <div className="flex gap-2">
                    <input type="color" value={form.header_color} onChange={e => setForm({ ...form, header_color: e.target.value })} className="h-9 w-10 cursor-pointer rounded border border-input bg-white p-1" />
                    <Input value={form.header_color} onChange={e => setForm({ ...form, header_color: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">红线颜色</label>
                  <div className="flex gap-2">
                    <input type="color" value={form.line_color} onChange={e => setForm({ ...form, line_color: e.target.value })} className="h-9 w-10 cursor-pointer rounded border border-input bg-white p-1" />
                    <Input value={form.line_color} onChange={e => setForm({ ...form, line_color: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">红线粗细（pt）</label>
                  <Input type="number" min={1} max={6} value={form.line_thickness_pt} onChange={e => setForm({ ...form, line_thickness_pt: parseInt(e.target.value) || 2 })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">标志上边缘（mm）</label>
                  <Input type="number" min={20} max={60} value={form.org_top_mm} onChange={e => setForm({ ...form, org_top_mm: parseInt(e.target.value) || 35 })} />
                  <p className="mt-1 text-[10px] text-primary-400">国标：距版心上边缘 35mm</p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">红线间距（mm）</label>
                  <Input type="number" min={1} max={10} value={form.line_gap_mm} onChange={e => setForm({ ...form, line_gap_mm: parseInt(e.target.value) || 4 })} />
                  <p className="mt-1 text-[10px] text-primary-400">国标：发文字号下 4mm</p>
                </div>
                <label className="flex items-end gap-2 pb-2 text-sm text-primary-700">
                  <input type="checkbox" checked={form.is_default} onChange={e => setForm({ ...form, is_default: e.target.checked })} />
                  设为默认红头
                </label>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-primary-700">关联印章</label>
                {seals.length === 0 ? (
                  <p className="rounded-lg bg-primary-50 px-3 py-2 text-xs text-primary-500">印章库还没有印章，请先到「印章库」上传。</p>
                ) : (
                  <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto rounded-lg border border-primary-100 p-2">
                    {seals.map(seal => (
                      <label key={seal.id} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-2 text-xs ${form.seal_ids.includes(seal.id) ? 'border-accent bg-accent-light/40' : 'border-primary-100 hover:bg-primary-50'}`}>
                        <input type="checkbox" checked={form.seal_ids.includes(seal.id)} onChange={() => toggleSeal(seal.id)} />
                        {seal.image_base64
                          ? <img src={seal.image_base64} alt="" className="h-7 w-7 object-contain" />
                          : <Stamp className="h-6 w-6 text-primary-300" />}
                        <span className="min-w-0 flex-1 truncate">{seal.name}</span>
                        {seal.is_default && <span className="text-[10px] text-status-success">默认</span>}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-primary-700">备注</label>
                <Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} placeholder="适用文种、使用说明等" />
              </div>
            </div>
          </div>

          {draftValidation && (
            <div className={`rounded-lg border p-3 text-xs ${draftValidation.compliant ? 'border-status-success bg-status-success-bg/40 text-status-success' : 'border-severity-p0 bg-severity-p0-bg/30 text-severity-p0'}`}>
              <div className="mb-1 flex items-center justify-between">
                <span className="font-medium">
                  {draftValidation.compliant ? 'GB/T 9704 §7.2 校验通过' : `标准校验：${draftValidation.issues.length} 项待修正`}
                </span>
              </div>
              {!draftValidation.compliant && (
                <ul className="space-y-1">
                  {draftValidation.issues.map(issue => (
                    <li key={issue.rule_id} className="flex gap-2">
                      <span className="shrink-0 font-mono">{issue.rule_id}</span>
                      <span className="text-primary-700">{issue.message}</span>
                      <span className="ml-auto shrink-0 rounded bg-white/70 px-1.5 py-0.5 text-[10px] text-primary-500">§{issue.standard_ref}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="mt-2 flex justify-end gap-2">
            <Button variant="outline" onClick={runValidation} disabled={validating}>
              {validating && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}标准校验
            </Button>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>取消</Button>
            <Button onClick={save} disabled={saving}>{saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}保存</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
