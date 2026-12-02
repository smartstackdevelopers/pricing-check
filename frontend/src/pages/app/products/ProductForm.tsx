import { useEffect, useState, type FormEvent } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router-dom';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Button, Card, ConfirmDialog, Field, Input, PageHeader, PageLoader, RadioCards, Select, Textarea } from '@/components/ui';
import { UpgradeModal } from '@/components/UpgradeModal';
import { notifyDataChanged } from '@/components/layout/AppLayout';
import { ApiError, productsApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { isValidUrl } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import type { ProductStatus } from '@/types';

const empty = { name: '', sku: '', description: '', imageUrl: '', category: '', sellingPrice: '', currency: 'USD', productUrl: '', targetPrice: '', status: 'ACTIVE' as ProductStatus };

export default function ProductForm() {
  const { id } = useParams();
  const editing = !!id;
  useDocumentTitle(editing ? 'Edit product' : 'Add product');
  const nav = useNavigate();
  const toast = useToast();
  const existing = useApi(() => (id ? productsApi.get(id) : Promise.resolve(null)), [id]);
  const cats = useApi(() => productsApi.categories());
  const [form, setForm] = useState(empty);
  const [initial, setInitial] = useState(JSON.stringify(empty));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [limitMsg, setLimitMsg] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const p = existing.data;
    if (p) {
      const f = {
        name: p.name, sku: p.sku, description: p.description, imageUrl: p.imageUrl ?? '', category: p.category, sellingPrice: String(p.sellingPrice),
        currency: p.currency, productUrl: p.productUrl ?? '', targetPrice: p.targetPrice ? String(p.targetPrice) : '', status: p.status,
      };
      setForm(f);
      setInitial(JSON.stringify(f));
    }
  }, [existing.data]);

  const dirty = JSON.stringify(form) !== initial && !saved;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm({ ...form, [k]: e.target.value });
    if (errors[k]) setErrors({ ...errors, [k]: '' });
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (form.name.trim().length < 2 || form.name.length > 200) e.name = 'Name must be 2–200 characters.';
    if (!(Number(form.sellingPrice) > 0)) e.sellingPrice = 'Selling price must be greater than 0.';
    if (form.targetPrice && !(Number(form.targetPrice) > 0)) e.targetPrice = 'Target price must be greater than 0.';
    if (form.productUrl && !isValidUrl(form.productUrl)) e.productUrl = 'Enter a valid URL.';
    if (form.sku && !/^[\w-]{2,40}$/.test(form.sku)) e.sku = 'Use 2–40 letters, numbers, dashes or underscores.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e: FormEvent, addCompetitor = false) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const payload = {
      name: form.name.trim(), sku: form.sku.trim(), description: form.description, imageUrl: form.imageUrl || undefined, category: form.category.trim() || 'Uncategorized',
      sellingPrice: Number(form.sellingPrice), currency: form.currency, productUrl: form.productUrl || undefined,
      targetPrice: form.targetPrice ? Number(form.targetPrice) : undefined, status: form.status,
    };
    try {
      const p = editing ? await productsApi.update(id!, payload) : await productsApi.create(payload);
      setSaved(true);
      toast.success(editing ? 'Product updated' : 'Product created');
      notifyDataChanged();
      setTimeout(() => nav(`/app/products/${p.id}${addCompetitor ? '?add=1' : ''}`), 0);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DUPLICATE_SKU') setErrors({ sku: err.message });
      else if (err instanceof ApiError && err.code === 'PLAN_LIMIT_REACHED') setLimitMsg(err.message);
      else toast.error('Could not save product');
    } finally {
      setSaving(false);
    }
  };

  if (existing.loading && editing) return <PageLoader />;

  return (
    <form onSubmit={(e) => submit(e)} noValidate>
      <PageHeader
        title={editing ? 'Edit product' : 'Add product'}
        breadcrumbs={[{ label: 'Products', to: '/app/products' }, ...(editing ? [{ label: form.name || '…', to: `/app/products/${id}` }] : []), { label: editing ? 'Edit' : 'New' }]}
        actions={
          <>
            <Button variant="outline" onClick={() => nav(-1)}>Cancel</Button>
            {!editing && <Button variant="secondary" loading={saving} onClick={(e) => submit(e as unknown as FormEvent, true)}>Save & add competitor</Button>}
            <Button type="submit" loading={saving}>Save product</Button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Basic information">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Product name" required error={errors.name} className="sm:col-span-2"><Input value={form.name} onChange={set('name')} invalid={!!errors.name} placeholder="e.g. Wireless Earbuds Pro X" /></Field>
              <Field label="SKU" error={errors.sku} hint="Unique within your workspace"><Input value={form.sku} onChange={set('sku')} invalid={!!errors.sku} className="font-mono" /></Field>
              <Field label="Category">
                <Input list="category-list" value={form.category} onChange={set('category')} placeholder="Select or type a new category" />
                <datalist id="category-list">{cats.data?.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="Description" className="sm:col-span-2"><Textarea rows={4} value={form.description} onChange={set('description')} /></Field>
            </div>
          </Card>
          <Card title="Pricing" subtitle="Your own selling price and the target you want to stay under">
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Selling price" required error={errors.sellingPrice}><Input type="number" min="0" step="0.01" prefix="$" value={form.sellingPrice} onChange={set('sellingPrice')} invalid={!!errors.sellingPrice} /></Field>
              <Field label="Currency" required>
                <Select value={form.currency} onChange={set('currency')} options={['USD', 'EUR', 'GBP', 'PKR', 'AED', 'CAD', 'AUD'].map((c) => ({ value: c, label: c }))} />
              </Field>
              <Field label="Target price" error={errors.targetPrice} hint="Alert when competitors go below"><Input type="number" min="0" step="0.01" prefix="$" value={form.targetPrice} onChange={set('targetPrice')} invalid={!!errors.targetPrice} /></Field>
              <Field label="Your product URL" error={errors.productUrl} className="sm:col-span-3"><Input value={form.productUrl} onChange={set('productUrl')} placeholder="https://www.mystore.com/p/…" invalid={!!errors.productUrl} /></Field>
            </div>
            {editing && existing.data && Number(form.sellingPrice) !== existing.data.sellingPrice && (
              <p className="mt-4 rounded-lg bg-sky-50 p-3 text-xs text-sky-800">Changing your selling price adds an entry to the product’s price history.</p>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Product image">
            {form.imageUrl ? (
              <div className="relative">
                <img src={form.imageUrl} alt="" className="aspect-square w-full rounded-xl object-cover" />
                <Button size="xs" variant="white" className="absolute right-2 top-2" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setForm({ ...form, imageUrl: '' })}>Remove</Button>
              </div>
            ) : (
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-center hover:border-primary-400 hover:bg-slate-50">
                <ImagePlus className="h-8 w-8 text-slate-400" />
                <span className="mt-2 text-sm font-medium text-slate-700">Upload image</span>
                <span className="text-xs text-slate-500">JPG, PNG or WebP · max 2 MB</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (f.size > 2 * 1024 * 1024) return toast.error('Image is larger than 2 MB');
                    const r = new FileReader();
                    r.onload = () => setForm((s) => ({ ...s, imageUrl: String(r.result) }));
                    r.readAsDataURL(f);
                  }}
                />
              </label>
            )}
          </Card>
          <Card title="Monitoring status">
            <RadioCards<ProductStatus>
              cols={2}
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={[
                { value: 'ACTIVE', label: 'Active', description: 'Prices are checked on schedule' },
                { value: 'PAUSED', label: 'Paused', description: 'No checks; history is kept' },
              ]}
            />
          </Card>
        </div>
      </div>
      <UpgradeModal open={!!limitMsg} onClose={() => setLimitMsg(null)} message={limitMsg ?? undefined} />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
        title="Discard unsaved changes?"
        message="You have changes that haven’t been saved. If you leave now they will be lost."
        confirmLabel="Discard changes"
      />
    </form>
  );
}
