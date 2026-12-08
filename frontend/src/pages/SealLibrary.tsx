// (c) 2026 Jose AI (https://www.linhut.cn)
// https://github.com/linhut/document-ai-assistant
// Licensed under the MIT License. See the LICENSE file for details.

/**
 * SealLibrary - 印章库
 * 管理公章/党委章/合同章等印章，红头档案可引用默认印章。
 */
import { useEffect, useState } from 'react';
import { ImagePlus, Loader2, Plus, Stamp, Star, Trash2 } from 'lucide-react';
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
  createSeal,
  deleteSeal,
  listSeals,
  setDefaultSeal,
  updateSeal,
  type Seal,
  type SealInput,
} from '@/api/resources';

const CATEGORIES = [
  { value: 'official', label: '公章' },
  { value: 'party', label: '党委章' },
  { value: 'contract', label: '合同章' },
  { value: 'other', label: '其他' },
];

const EMPTY_FORM: SealInput = {
  name: '',
  category: 'official',
  image_base64: '',
  width_mm: 40,
  height_mm: 40,
  offset_x_mm: 30,
  offset_y_mm: 25,
  page_number: 0,
  apply_over_date: true,
  is_default: false,
  notes: '',
};

function categoryLabel(value: string) {
  return CATEGORIES.find(c => c.value === value)?.label || '其他';
}

function errorMessage(error: unknown, fallback: string) {
  const data = (error as { response?: { data?: { detail?: string } } })?.response?.data;
  return data?.detail || fallback;
}

export default function SealLibrary() {
  const { success, error: showError, confirm } = useToast();
  const [seals, setSeals] = useState<Seal[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Seal | null>(null);
  const [form, setForm] = useState<SealInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    listSeals()
      .then(r => setSeals(r.items))
      .catch(e => showError('加载失败', errorMessage(e, '无法读取印章库')))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (seal: Seal) => {
    setEditing(seal);
    setForm({
      name: seal.name,
      category: seal.category,
      image_base64: seal.image_base64,
      width_mm: seal.width_mm,
      height_mm: seal.height_mm,
      offset_x_mm: seal.offset_x_mm,
      offset_y_mm: seal.offset_y_mm,
      page_number: seal.page_number,
      apply_over_date: seal.apply_over_date,
      is_default: seal.is_default,
      notes: seal.notes,
    });
    setDialogOpen(true);
  };

  const handleImage = (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg)$/.test(file.type)) {
      showError('格式不支持', '请上传 PNG 或 JPEG 图片');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showError('图片过大', '印章图片不能超过 4MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm(prev => ({ ...prev, image_base64: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const save = async () => {
    if (!form.name.trim()) {
      showError('提示', '请填写印章名称');
      return;
    }
    if (!editing && !form.image_base64) {
      showError('提示', '请上传印章图片');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateSeal(editing.id, form);
        success('已保存', '印章档案已更新');
      } else {
        await createSeal(form);
        success('已创建', '印章已加入印章库');
      }
      setDialogOpen(false);
      load();
    } catch (e) {
      showError('保存失败', errorMessage(e, '请检查填写内容'));
    } finally {
      setSaving(false);
    }
  };

  const makeDefault = async (seal: Seal) => {
    try {
      await setDefaultSeal(seal.id);
      success('已设为默认', seal.name);
      load();
    } catch (e) {
      showError('操作失败', errorMessage(e, '请稍后重试'));
    }
  };

  const remove = async (seal: Seal) => {
    if (!await confirm('删除印章', `确认删除「${seal.name}」？删除后引用它的红头档案将不再关联该印章。`)) return;
    try {
      await deleteSeal(seal.id);
      success('已删除', seal.name);
      load();
    } catch (e) {
      showError('删除失败', errorMessage(e, '请稍后重试'));
    }
  };

  return (
    <div className="w-full min-h-full bg-primary-50">
      <PageHeader
        title="印章库"
        description="集中管理公章、党委章、合同章；红头档案可关联默认印章。"
        actions={<Button onClick={openCreate}><Plus className="mr-1 h-4 w-4" />新增印章</Button>}
      />

      <div className="p-4 md:p-6 lg:p-8">
        {loading ? (
          <div className="flex h-60 items-center justify-center text-primary-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />加载中
          </div>
        ) : seals.length === 0 ? (
          <Card className="border-dashed border-primary-200">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <Stamp className="mb-4 h-14 w-14 text-primary-200" />
              <p className="text-base font-medium text-primary-800">还没有印章档案</p>
              <p className="mt-1 max-w-sm text-sm text-primary-500">
                上传透明底 PNG 印章后，可在红头档案中关联，导出公文时自动盖章。
              </p>
              <Button className="mt-5" onClick={openCreate}><ImagePlus className="mr-1 h-4 w-4" />上传第一枚印章</Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {seals.map(seal => (
              <Card key={seal.id} className="overflow-hidden border-primary-200 transition-shadow hover:shadow-md">
                <CardContent className="p-5">
                  <div className="flex items-start gap-4">
                    <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl border border-primary-100 bg-white">
                      {seal.image_base64
                        ? <img src={seal.image_base64} alt={seal.name} className="h-full w-full object-contain p-1" />
                        : <Stamp className="h-8 w-8 text-primary-300" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-base font-semibold text-primary-900">{seal.name}</h3>
                        {seal.is_default && <Badge className="bg-status-success-bg text-status-success">默认</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-primary-500">
                        {categoryLabel(seal.category)} · {seal.width_mm}×{seal.height_mm}mm
                      </p>
                      <p className="mt-1 text-xs text-primary-400">
                        {seal.page_number > 0 ? `第 ${seal.page_number} 页` : '最后一页'} · 偏移 {seal.offset_x_mm},{seal.offset_y_mm}mm
                      </p>
                      {seal.notes && <p className="mt-2 line-clamp-2 text-xs text-primary-500">{seal.notes}</p>}
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-end gap-1 border-t border-primary-50 pt-3">
                    {!seal.is_default && (
                      <Button variant="ghost" size="sm" onClick={() => makeDefault(seal)}>
                        <Star className="mr-1 h-3.5 w-3.5" />设为默认
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => openEdit(seal)}>编辑</Button>
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => remove(seal)}>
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
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? '编辑印章' : '新增印章'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 md:grid-cols-[180px,1fr]">
            <div>
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-primary-200 bg-white">
                {form.image_base64
                  ? <img src={form.image_base64} alt="印章预览" className="h-full w-full object-contain p-2" />
                  : <div className="text-center text-primary-400"><Stamp className="mx-auto mb-2 h-10 w-10" /><span className="text-xs">透明底 PNG 效果最佳</span></div>}
              </div>
              <label className="mt-3 inline-flex w-full cursor-pointer items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm hover:bg-primary-50">
                <ImagePlus className="mr-1 h-4 w-4" />{form.image_base64 ? '更换图片' : '上传图片'}
                <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={e => handleImage(e.target.files?.[0])} />
              </label>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-primary-700">印章名称</label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="XX市人民政府公章" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">印章类型</label>
                  <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">盖章页码</label>
                  <Input type="number" min={0} value={form.page_number} onChange={e => setForm({ ...form, page_number: parseInt(e.target.value) || 0 })} />
                  <p className="mt-1 text-[10px] text-primary-400">0 表示最后一页</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">宽度（mm）</label>
                  <Input type="number" min={10} value={form.width_mm} onChange={e => setForm({ ...form, width_mm: parseInt(e.target.value) || 40 })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">高度（mm）</label>
                  <Input type="number" min={10} value={form.height_mm} onChange={e => setForm({ ...form, height_mm: parseInt(e.target.value) || 40 })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">水平偏移（mm）</label>
                  <Input type="number" value={form.offset_x_mm} onChange={e => setForm({ ...form, offset_x_mm: parseInt(e.target.value) || 0 })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-primary-700">垂直偏移（mm）</label>
                  <Input type="number" value={form.offset_y_mm} onChange={e => setForm({ ...form, offset_y_mm: parseInt(e.target.value) || 0 })} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm text-primary-700">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={form.apply_over_date} onChange={e => setForm({ ...form, apply_over_date: e.target.checked })} />
                  压成文日期
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={form.is_default} onChange={e => setForm({ ...form, is_default: e.target.checked })} />
                  设为默认印章
                </label>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-primary-700">备注</label>
                <Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} placeholder="使用范围、保管人等信息" />
              </div>
            </div>
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>取消</Button>
            <Button onClick={save} disabled={saving}>{saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}保存</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
