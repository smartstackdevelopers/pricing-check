import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, ExternalLink, Pause, Pencil, Trash2 } from 'lucide-react';
import { Badge, Button, Card, ConfirmDialog, DataTable, ErrorState, PageHeader, PageLoader, StatCard, StatusPill, type Column } from '@/components/ui';
import { competitorProductsApi, competitorsApi, type CompetitorProductRow } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, date, money, timeAgo } from '@/lib/utils';
import { usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { CompetitorFormModal, GapText } from './CompetitorsList';

export default function CompetitorDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { canEdit } = usePermissions();
  const comp = useApi(() => competitorsApi.get(id), [id]);
  const urls = useApi(() => competitorProductsApi.forCompetitor(id), [id]);
  const [edit, setEdit] = useState(false);
  const [pauseAll, setPauseAll] = useState(false);
  const [remove, setRemove] = useState<CompetitorProductRow | null>(null);
  useDocumentTitle(comp.data?.name ?? 'Competitor');

  if (comp.loading) return <PageLoader />;
  if (!comp.data) return <Card><ErrorState message="Competitor not found." onRetry={() => nav('/app/competitors')} /></Card>;
  const c = comp.data;

  const rows = [...(urls.data ?? [])].sort((a, b) => (b.monitoringStatus === 'FAILING' ? 1 : 0) - (a.monitoringStatus === 'FAILING' ? 1 : 0));
  const columns: Column<CompetitorProductRow>[] = [
    { key: 'p', header: 'My product', sortValue: (r) => r.product.name, cell: (r) => <span className="font-semibold text-slate-900">{r.product.name}</span> },
    { key: 'url', header: 'URL', cell: (r) => <a href={r.url} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} className="flex max-w-[200px] items-center gap-1 truncate text-xs text-primary-600 hover:underline"><span className="truncate">{r.url.replace(/^https?:\/\/(www\.)?/, '')}</span><ExternalLink className="h-3 w-3 shrink-0" /></a> },
    { key: 'their', header: 'Their price', sortValue: (r) => r.currentPrice ?? 0, cell: (r) => <span className="nums font-semibold">{money(r.currentPrice)}</span> },
    { key: 'mine', header: 'My price', sortValue: (r) => r.product.sellingPrice, cell: (r) => <span className="nums">{money(r.product.sellingPrice)}</span> },
    { key: 'diff', header: 'Diff', sortValue: (r) => r.diff ?? 0, cell: (r) => <GapText v={r.diff} /> },
    { key: 'stock', header: 'Stock', cell: (r) => <StatusPill status={r.availability} /> },
    { key: 'checked', header: 'Last check', sortValue: (r) => r.lastCheckedAt ?? '', cell: (r) => <span className="text-xs text-slate-500">{timeAgo(r.lastCheckedAt)}</span> },
    { key: 'status', header: 'Status', cell: (r) => <StatusPill status={r.monitoringStatus} /> },
    { key: 'x', header: '', cell: (r) => canEdit && <Button size="xs" variant="ghost" onClick={(e) => { e.stopPropagation(); setRemove(r); }} aria-label="Remove URL"><Trash2 className="h-3.5 w-3.5" /></Button> },
  ];

  return (
    <>
      <PageHeader
        title={c.name}
        breadcrumbs={[{ label: 'Competitors', to: '/app/competitors' }, { label: c.name }]}
        subtitle={<span className="flex flex-wrap items-center gap-2"><a className="link" href={c.websiteUrl} target="_blank" rel="noreferrer noopener">{c.domain}</a> · added {date(c.createdAt)} {c.supported ? <Badge tone="green"><BadgeCheck className="h-3 w-3" /> Supported</Badge> : <Badge tone="amber">Generic extraction</Badge>}</span>}
        actions={canEdit && (
          <>
            <Button variant="outline" icon={<Pause className="h-4 w-4" />} onClick={() => setPauseAll(true)}>Pause all URLs</Button>
            <Button icon={<Pencil className="h-4 w-4" />} onClick={() => setEdit(true)}>Edit</Button>
          </>
        )}
      />
      {c.notes && <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600"><b className="text-slate-900">Notes:</b> {c.notes}</div>}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Tracked URLs" value={c.urls} color="indigo" />
        <StatCard label="Cheaper than me" value={c.cheaperThanMe} color="red" hint="products" />
        <StatCard label="More expensive" value={c.pricierThanMe} color="green" hint="products" />
        <StatCard label="Check success rate" value={`${c.successRate}%`} color={c.successRate < 90 ? 'red' : 'teal'} />
      </div>
      <DataTable rows={rows} loading={urls.loading} columns={columns} rowKey={(r) => r.id} searchable={(r) => r.product.name + r.url} onRowClick={(r) => nav(`/app/products/${r.productId}`)} />
      <p className={cn('mt-3 text-xs text-slate-500')}>Failing URLs are pinned to the top. Add new URLs from a product page.</p>

      <CompetitorFormModal open={edit} onClose={() => setEdit(false)} initial={c} onSaved={comp.reload} />
      <ConfirmDialog
        open={pauseAll}
        danger={false}
        onClose={() => setPauseAll(false)}
        title="Pause all URLs?"
        message={`No more checks will run for ${c.name} until you resume each URL.`}
        confirmLabel="Pause all"
        onConfirm={async () => {
          await Promise.all((urls.data ?? []).map((u) => competitorProductsApi.setStatus(u.id, 'PAUSED')));
          toast.success('All URLs paused');
          setPauseAll(false);
          urls.reload();
        }}
      />
      <ConfirmDialog
        open={!!remove}
        onClose={() => setRemove(null)}
        title="Remove URL?"
        message={<>Stop tracking <b>{remove?.product.name}</b> on {c.name}.</>}
        confirmLabel="Remove"
        onConfirm={async () => {
          await competitorProductsApi.remove(remove!.id);
          toast.success('URL removed');
          setRemove(null);
          urls.reload();
          comp.reload();
        }}
      />
    </>
  );
}
