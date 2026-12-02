import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, ExternalLink, LayoutGrid, List, Pencil, Plus, Store, Trash2 } from 'lucide-react';
import {
  Badge, Button, ConfirmDialog, DataTable, EmptyState, Field, Input, Menu, Modal, PageHeader, Skeleton, StatusPill, Textarea, type Column,
} from '@/components/ui';
import { notifyDataChanged } from '@/components/layout/AppLayout';
import { ApiError, competitorsApi, type CompetitorRow } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, isValidUrl } from '@/lib/utils';
import { usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export function CompetitorFormModal({ open, onClose, initial, onSaved }: { open: boolean; onClose: () => void; initial?: CompetitorRow | null; onSaved: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', websiteUrl: '', notes: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setForm({ name: initial?.name ?? '', websiteUrl: initial?.websiteUrl ?? '', notes: initial?.notes ?? '' });
      setErrors({});
    }
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (form.name.trim().length < 2) er.name = 'Enter the store name.';
    if (!isValidUrl(form.websiteUrl)) er.websiteUrl = 'Enter a valid website URL (https://…).';
    setErrors(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    try {
      if (initial) await competitorsApi.update(initial.id, form);
      else await competitorsApi.create(form);
      toast.success(initial ? 'Competitor updated' : 'Competitor added');
      onSaved();
      onClose();
    } catch (err) {
      setErrors({ websiteUrl: err instanceof ApiError ? err.message : 'Could not save' });
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit competitor' : 'Add competitor'}
      description="A competitor is a store. You add its product URLs from each product page."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={saving} onClick={submit}>{initial ? 'Save changes' : 'Add competitor'}</Button></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Store name" required error={errors.name}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} invalid={!!errors.name} autoFocus /></Field>
        <Field label="Website URL" required error={errors.websiteUrl} hint="Domain is detected automatically"><Input value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} placeholder="https://www.competitor.com" invalid={!!errors.websiteUrl} /></Field>
        <Field label="Notes"><Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="e.g. Runs weekend promotions" /></Field>
      </form>
    </Modal>
  );
}

export default function CompetitorsList() {
  useDocumentTitle('Competitors');
  const nav = useNavigate();
  const toast = useToast();
  const { canEdit } = usePermissions();
  const { data, loading, error, reload, refetch } = useApi(() => competitorsApi.list());
  const [view, setView] = useState<'grid' | 'table'>('grid');
  const [edit, setEdit] = useState<CompetitorRow | null | undefined>(undefined);
  const [del, setDel] = useState<CompetitorRow | null>(null);

  const columns: Column<CompetitorRow>[] = [
    { key: 'name', header: 'Competitor', sortValue: (r) => r.name, cell: (r) => <div><p className="font-semibold text-slate-900">{r.name}</p><p className="text-xs text-slate-500">{r.domain}</p></div> },
    { key: 'urls', header: 'Tracked URLs', sortValue: (r) => r.urls, cell: (r) => <span className="nums">{r.urls}</span> },
    { key: 'gap', header: 'Avg gap vs me', sortValue: (r) => r.avgGap ?? 0, cell: (r) => <GapText v={r.avgGap} /> },
    { key: 'cheaper', header: 'Cheaper than me', sortValue: (r) => r.cheaperThanMe, cell: (r) => <span className="nums">{r.cheaperThanMe}</span> },
    { key: 'success', header: 'Success rate', sortValue: (r) => r.successRate, cell: (r) => <span className={cn('nums font-semibold', r.successRate < 90 ? 'text-rose-600' : 'text-slate-700')}>{r.successRate}%</span> },
    { key: 'supported', header: 'Site', cell: (r) => (r.supported ? <Badge tone="green"><BadgeCheck className="h-3 w-3" /> Supported</Badge> : <Badge tone="amber">Generic</Badge>) },
    { key: 'status', header: 'Status', cell: (r) => <StatusPill status={r.status} /> },
    { key: 'a', header: '', cell: (r) => canEdit && <RowMenu r={r} onEdit={() => setEdit(r)} onDelete={() => setDel(r)} /> },
  ];

  return (
    <>
      <PageHeader
        title="Competitors"
        subtitle="Stores you monitor. Add product URLs from each product’s page."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button aria-label="Grid view" onClick={() => setView('grid')} className={cn('rounded-md p-1.5', view === 'grid' ? 'bg-slate-100 text-slate-900' : 'text-slate-400')}><LayoutGrid className="h-4 w-4" /></button>
              <button aria-label="Table view" onClick={() => setView('table')} className={cn('rounded-md p-1.5', view === 'table' ? 'bg-slate-100 text-slate-900' : 'text-slate-400')}><List className="h-4 w-4" /></button>
            </div>
            {canEdit && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEdit(null)}>Add competitor</Button>}
          </>
        }
      />
      {view === 'table' ? (
        <DataTable rows={data} loading={loading} error={error} onRetry={refetch} columns={columns} rowKey={(r) => r.id} searchable={(r) => r.name + r.domain} onRowClick={(r) => nav(`/app/competitors/${r.id}`)} />
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-44" />)}</div>
      ) : data?.length === 0 ? (
        <div className="card"><EmptyState icon={<Store className="h-7 w-7" />} title="No competitors yet" description="Add the stores you compete with. Then link their product pages to your products." action={canEdit && <Button onClick={() => setEdit(null)}>Add competitor</Button>} /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data?.map((c) => (
            <div key={c.id} className="card cursor-pointer p-5 transition hover:-translate-y-0.5 hover:shadow-md" onClick={() => nav(`/app/competitors/${c.id}`)}>
              <div className="flex items-start gap-3">
                <img src={`https://www.google.com/s2/favicons?domain=${c.domain}&sz=64`} alt="" className="h-10 w-10 rounded-lg border border-slate-200 bg-white p-1.5" onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-slate-900">{c.name}</p>
                  <a href={c.websiteUrl} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} className="flex items-center gap-1 text-xs text-slate-500 hover:text-primary-600">{c.domain} <ExternalLink className="h-3 w-3" /></a>
                </div>
                {canEdit && <div onClick={(e) => e.stopPropagation()}><RowMenu r={c} onEdit={() => setEdit(c)} onDelete={() => setDel(c)} /></div>}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {c.supported ? <Badge tone="green"><BadgeCheck className="h-3 w-3" /> Supported site</Badge> : <Badge tone="amber">Generic extraction</Badge>}
                <StatusPill status={c.status} />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center">
                <div><p className="nums text-lg font-bold text-slate-900">{c.urls}</p><p className="text-[11px] text-slate-500">URLs</p></div>
                <div><p className="text-lg font-bold"><GapText v={c.avgGap} /></p><p className="text-[11px] text-slate-500">avg gap</p></div>
                <div><p className={cn('nums text-lg font-bold', c.successRate < 90 ? 'text-rose-600' : 'text-slate-900')}>{c.successRate}%</p><p className="text-[11px] text-slate-500">success</p></div>
              </div>
            </div>
          ))}
        </div>
      )}
      <CompetitorFormModal open={edit !== undefined} onClose={() => setEdit(undefined)} initial={edit} onSaved={reload} />
      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        title={`Delete ${del?.name}?`}
        message={<>Its <b>{del?.urls}</b> tracked product URLs will stop being monitored. Price history is kept for 30 days.</>}
        confirmLabel="Delete competitor"
        onConfirm={async () => {
          await competitorsApi.remove(del!.id);
          toast.success('Competitor deleted');
          setDel(null);
          notifyDataChanged();
          reload();
        }}
      />
    </>
  );
}

export function GapText({ v }: { v: number | null }) {
  if (v === null) return <span className="text-slate-400">—</span>;
  return <span className={cn('nums font-semibold', v < 0 ? 'text-rose-600' : 'text-green-600')} title={v < 0 ? 'Competitor is cheaper than you on average' : 'Competitor is more expensive on average'}>{v > 0 ? '+' : ''}{v.toFixed(1)}%</span>;
}

function RowMenu({ r, onEdit, onDelete }: { r: CompetitorRow; onEdit: () => void; onDelete: () => void }) {
  return (
    <Menu
      items={[
        { label: 'Edit', icon: <Pencil className="h-4 w-4" />, onClick: onEdit },
        { label: 'Visit website', icon: <ExternalLink className="h-4 w-4" />, onClick: () => window.open(r.websiteUrl, '_blank', 'noopener') },
        'divider',
        { label: 'Delete', icon: <Trash2 className="h-4 w-4" />, danger: true, onClick: onDelete },
      ]}
    />
  );
}
