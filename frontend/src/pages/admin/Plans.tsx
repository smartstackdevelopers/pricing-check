import { useEffect, useState } from 'react';
import { Archive, ArchiveRestore, ArrowLeft, ArrowRight, Pencil, Plus, Users, X } from 'lucide-react';
import { Badge, Button, Card, ConfirmDialog, Drawer, Field, Input, PageHeader, PageLoader, Switch, Textarea } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import type { Plan } from '@/types';

const blank: Plan = { id: '', name: '', slug: '', description: '', priceMonthly: 0, priceYearly: 0, productLimit: 100, urlLimit: 500, checkIntervalHours: 24, historyDays: 90, features: [], isActive: true, isPublic: true, trialDays: 14, subscribers: 0 };

export default function Plans() {
  useDocumentTitle('Plans');
  const { data, loading, reload } = useApi(() => adminApi.plans());
  const toast = useToast();
  const [edit, setEdit] = useState<Plan | null>(null);
  const [archive, setArchive] = useState<Plan | null>(null);
  if (loading || !data) return <PageLoader />;

  const move = async (i: number, dir: -1 | 1) => {
    const ids = data.map((p) => p.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    await adminApi.reorderPlans(ids);
    toast.success('Plan order updated', 'The pricing page uses the new order.');
    reload();
  };

  return (
    <>
      <PageHeader title="Plans" subtitle="Pricing, limits and features shown on the website and enforced by the API. The order here is the order on the pricing page." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEdit({ ...blank, features: [] })}>New plan</Button>} />
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {data.map((p, i) => (
          <Card key={p.id} className={cn(!p.isActive && 'opacity-60')}>
            <div className="-mt-1 mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-semibold text-slate-400">#{i + 1}</span>
              <div className="flex gap-1">
                <Button size="xs" variant="ghost" aria-label={`Move ${p.name} earlier`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowLeft className="h-3.5 w-3.5" /></Button>
                <Button size="xs" variant="ghost" aria-label={`Move ${p.name} later`} disabled={i === data.length - 1} onClick={() => move(i, 1)}><ArrowRight className="h-3.5 w-3.5" /></Button>
                <Button size="xs" variant="ghost" icon={p.isActive ? <Archive className="h-3.5 w-3.5" /> : <ArchiveRestore className="h-3.5 w-3.5" />} onClick={() => setArchive(p)}>{p.isActive ? 'Archive' : 'Restore'}</Button>
              </div>
            </div>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-lg font-bold text-slate-900">{p.name}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {p.isActive ? <Badge tone="green">Active</Badge> : <Badge>Archived</Badge>}
                  {!p.isPublic && <Badge tone="amber">Hidden</Badge>}
                  {p.popular && <Badge tone="indigo">Popular</Badge>}
                </div>
              </div>
              <Button size="sm" variant="outline" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEdit({ ...p, features: [...p.features] })}>Edit</Button>
            </div>
            <p className="nums mt-4 text-3xl font-extrabold text-slate-900">{p.priceMonthly === null ? 'Custom' : `$${p.priceMonthly}`}<span className="text-sm font-medium text-slate-500">{p.priceMonthly !== null && ' /mo'}</span></p>
            {p.priceYearly !== null && <p className="text-xs text-slate-500">${p.priceYearly} / year</p>}
            <dl className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-sm">
              <Row k="Products" v={p.productLimit ?? 'Unlimited'} />
              <Row k="Competitor URLs" v={p.urlLimit ?? 'Unlimited'} />
              <Row k="Check every" v={`${p.checkIntervalHours} h`} />
              <Row k="History" v={p.historyDays ? `${p.historyDays} days` : 'Unlimited'} />
              <Row k="Trial" v={`${p.trialDays} days`} />
            </dl>
            <p className="mt-4 flex items-center gap-1.5 text-sm text-slate-600"><Users className="h-4 w-4" /> <b className="nums">{p.subscribers}</b> subscribers</p>
          </Card>
        ))}
      </div>
      <PlanDrawer plan={edit} onClose={() => setEdit(null)} onSaved={reload} />
      <ConfirmDialog
        open={!!archive}
        danger={!!archive?.isActive}
        onClose={() => setArchive(null)}
        title={archive?.isActive ? `Archive ${archive?.name}?` : `Restore ${archive?.name}?`}
        message={archive?.isActive
          ? <>New customers can no longer choose this plan. The <b>{archive?.subscribers}</b> existing subscribers keep it at their current price. Plans with subscribers cannot be deleted, only archived.</>
          : 'The plan can be purchased again and appears on the pricing page if it is public.'}
        confirmLabel={archive?.isActive ? 'Archive plan' : 'Restore plan'}
        onConfirm={async () => {
          await adminApi.setPlanArchived(archive!.id, archive!.isActive);
          toast.success(archive!.isActive ? 'Plan archived' : 'Plan restored');
          setArchive(null);
          reload();
        }}
      />
    </>
  );
}

function Row({ k, v }: { k: string; v: string | number }) {
  return <div className="flex justify-between"><dt className="text-slate-500">{k}</dt><dd className="nums font-medium text-slate-900">{typeof v === 'number' ? v.toLocaleString() : v}</dd></div>;
}

const numOrNull = (s: string) => (s.trim() === '' ? null : Number(s));

function PlanDrawer({ plan, onClose, onSaved }: { plan: Plan | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [p, setP] = useState<Plan>(blank);
  const [feature, setFeature] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (plan) { setP(plan); setErrors({}); } }, [plan]);

  const numField = (key: 'priceMonthly' | 'priceYearly' | 'productLimit' | 'urlLimit' | 'historyDays', label: string, hint: string) => (
    <Field label={label} hint={hint} error={errors[key]}>
      <Input type="number" min={0} value={p[key] ?? ''} onChange={(e) => setP({ ...p, [key]: numOrNull(e.target.value) })} invalid={!!errors[key]} />
    </Field>
  );

  const save = async () => {
    const er: Record<string, string> = {};
    if (!p.name.trim()) er.name = 'Enter a name.';
    (['priceMonthly', 'priceYearly', 'productLimit', 'urlLimit', 'historyDays'] as const).forEach((k) => { const v = p[k]; if (v !== null && (Number.isNaN(v) || v < 0)) er[k] = 'Must be 0 or more.'; });
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    await adminApi.savePlan({ ...p, slug: p.slug || p.name.toLowerCase().replace(/\s+/g, '-') });
    setBusy(false);
    toast.success(p.id ? 'Plan updated. Existing subscribers keep their price.' : 'Plan created');
    onSaved();
    onClose();
  };

  return (
    <Drawer open={!!plan} onClose={onClose} width="max-w-xl" title={p.id ? `Edit ${plan?.name}` : 'New plan'} description="Price changes apply to new subscriptions. Stripe prices are created automatically." footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save plan</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required error={errors.name}><Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} invalid={!!errors.name} /></Field>
          <Field label="Slug" hint="Used in URLs"><Input value={p.slug} onChange={(e) => setP({ ...p, slug: e.target.value })} placeholder="auto" /></Field>
        </div>
        <Field label="Description"><Textarea rows={2} value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {numField('priceMonthly', 'Monthly price ($)', 'Empty = custom pricing')}
          {numField('priceYearly', 'Yearly price ($)', 'Empty = custom pricing')}
          {numField('productLimit', 'Product limit', 'Empty = unlimited')}
          {numField('urlLimit', 'Competitor URL limit', 'Empty = unlimited')}
          <Field label="Check interval (hours)"><Input type="number" min={1} value={p.checkIntervalHours} onChange={(e) => setP({ ...p, checkIntervalHours: Number(e.target.value) })} /></Field>
          {numField('historyDays', 'History retention (days)', 'Empty = unlimited')}
          <Field label="Trial days"><Input type="number" min={0} value={p.trialDays} onChange={(e) => setP({ ...p, trialDays: Number(e.target.value) })} /></Field>
        </div>
        <Field label="Features" hint="Shown on the pricing page">
          <div className="flex gap-2">
            <Input value={feature} onChange={(e) => setFeature(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && feature.trim()) { e.preventDefault(); setP({ ...p, features: [...p.features, feature.trim()] }); setFeature(''); } }} placeholder="e.g. Email alerts" />
            <Button variant="outline" onClick={() => { if (feature.trim()) { setP({ ...p, features: [...p.features, feature.trim()] }); setFeature(''); } }}>Add</Button>
          </div>
        </Field>
        <ul className="space-y-1.5">
          {p.features.map((f, i) => (
            <li key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">{f}<button aria-label="Remove feature" onClick={() => setP({ ...p, features: p.features.filter((_, j) => j !== i) })}><X className="h-4 w-4 text-slate-400 hover:text-rose-600" /></button></li>
          ))}
        </ul>
        <div className="space-y-3 rounded-lg border border-slate-200 p-4">
          <Switch checked={p.isActive} onChange={(v) => setP({ ...p, isActive: v })} label="Active" description="Inactive plans cannot be purchased" />
          <Switch checked={p.isPublic} onChange={(v) => setP({ ...p, isPublic: v })} label="Show on pricing page" />
          <Switch checked={!!p.popular} onChange={(v) => setP({ ...p, popular: v })} label="Highlight as most popular" />
        </div>
      </div>
    </Drawer>
  );
}
