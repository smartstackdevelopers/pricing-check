import { useEffect, useState } from 'react';
import { CalendarClock, Download, FileBarChart, FileSpreadsheet, History, RefreshCw, Store, Table2, Trash2 } from 'lucide-react';
import { Badge, Button, ConfirmDialog, DataTable, Drawer, EmptyState, Field, Input, PageHeader, RadioCards, Select, StatusPill, type Column } from '@/components/ui';
import { competitorsApi, productsApi, REPORT_TTL_DAYS, reportExpiresAt, reportsApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, dateTime, downloadCsv } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import type { Report, ReportType } from '@/types';

export const reportTypes: Record<ReportType, { label: string; description: string; icon: JSX.Element; color: string }> = {
  COMPARISON: { label: 'Price comparison', description: 'All products vs all competitors, current prices.', icon: <Table2 className="h-5 w-5" />, color: 'bg-primary-50 text-primary-600' },
  COMPETITOR: { label: 'Competitor report', description: 'Every tracked URL for one competitor.', icon: <Store className="h-5 w-5" />, color: 'bg-teal-50 text-teal-600' },
  HISTORY: { label: 'Price history', description: 'Daily prices for a product over a period.', icon: <History className="h-5 w-5" />, color: 'bg-orange-50 text-orange-600' },
  CHANGES: { label: 'Price changes', description: 'All increases and decreases in a period.', icon: <FileBarChart className="h-5 w-5" />, color: 'bg-violet-50 text-violet-600' },
};

export default function Reports() {
  useDocumentTitle('Reports');
  const toast = useToast();
  const { data, loading, error, refetch, reload } = useApi(() => reportsApi.list());
  const [open, setOpen] = useState<ReportType | null>(null);
  const [del, setDel] = useState<Report | null>(null);

  // poll while reports are being generated
  const busy = data?.some((r) => r.status === 'QUEUED' || r.status === 'PROCESSING');
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(reload, 1500);
    return () => clearInterval(t);
  }, [busy, reload]);

  const [regen, setRegen] = useState<string | null>(null);
  const isExpired = (r: Report) => r.status === 'READY' && reportExpiresAt(r).getTime() <= Date.now();
  const regenerate = async (r: Report) => {
    setRegen(r.id);
    try {
      await reportsApi.regenerate(r.id);
      toast.info('Report queued again', 'It will be ready in a few seconds.');
      reload();
    } catch {
      toast.error('Could not regenerate the report');
    } finally {
      setRegen(null);
    }
  };

  const download = (r: Report) => {
    downloadCsv(`${r.name.replace(/\s+/g, '-').toLowerCase()}.csv`, [['Report', r.name], ['Type', reportTypes[r.type].label], ['Rows', r.rows], ['Generated', dateTime(r.createdAt)]]);
    toast.success('Download started');
  };

  const columns: Column<Report>[] = [
    { key: 'name', header: 'Report', sortValue: (r) => r.name, cell: (r) => <div className="flex items-center gap-3"><span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', reportTypes[r.type].color)}>{reportTypes[r.type].icon}</span><div><p className="font-semibold text-slate-900">{r.name}</p><p className="text-xs text-slate-500">{reportTypes[r.type].label}</p></div></div> },
    { key: 'format', header: 'Format', cell: (r) => <span className="text-xs font-semibold text-slate-600">{r.format}</span> },
    { key: 'rows', header: 'Rows', sortValue: (r) => r.rows, cell: (r) => <span className="nums">{r.status === 'READY' ? r.rows.toLocaleString() : '—'}</span> },
    { key: 'by', header: 'Created by', cell: (r) => r.createdBy },
    { key: 'at', header: 'Created', sortValue: (r) => r.createdAt, cell: (r) => <span className="text-xs text-slate-500">{dateTime(r.createdAt)}</span> },
    { key: 'status', header: 'Status', cell: (r) => (isExpired(r) ? <Badge>Expired</Badge> : <StatusPill status={r.status} />) },
    {
      key: 'exp', header: 'Expires', sortValue: (r) => r.createdAt, cell: (r) => {
        if (r.status !== 'READY') return <span className="text-xs text-slate-400">—</span>;
        const days = Math.ceil((reportExpiresAt(r).getTime() - Date.now()) / 864e5);
        return days <= 0
          ? <span className="text-xs text-slate-400">File deleted</span>
          : <span className={cn('text-xs', days <= 3 ? 'font-semibold text-amber-700' : 'text-slate-500')} title={dateTime(reportExpiresAt(r).toISOString())}>in {days} day{days > 1 ? 's' : ''}</span>;
      },
    },
    {
      key: 'a', header: '', cell: (r) => (
        <div className="flex justify-end gap-1">
          {r.status === 'FAILED' || isExpired(r) ? (
            <Button size="xs" variant="outline" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={regen === r.id} onClick={() => regenerate(r)}>Regenerate</Button>
          ) : (
            <Button size="xs" variant="outline" icon={<Download className="h-3.5 w-3.5" />} disabled={r.status !== 'READY'} onClick={() => download(r)}>Download</Button>
          )}
          <Button size="xs" variant="ghost" aria-label="Delete report" onClick={() => setDel(r)}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Reports" subtitle="Generate and download exports of your pricing data." actions={<Button variant="outline" icon={<CalendarClock className="h-4 w-4" />} to="/app/reports/scheduled">Scheduled reports</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(reportTypes) as ReportType[]).map((t) => (
          <button key={t} onClick={() => setOpen(t)} className="card group p-5 text-left transition hover:-translate-y-0.5 hover:shadow-md">
            <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', reportTypes[t].color)}>{reportTypes[t].icon}</span>
            <p className="mt-3 font-semibold text-slate-900">{reportTypes[t].label}</p>
            <p className="mt-1 text-sm text-slate-500">{reportTypes[t].description}</p>
            <p className="mt-3 text-sm font-semibold text-primary-600 group-hover:underline">Generate →</p>
          </button>
        ))}
      </div>
      <h2 className="mb-3 text-lg font-semibold">Generated reports</h2>
      <DataTable rows={data} loading={loading} error={error} onRetry={refetch} columns={columns} rowKey={(r) => r.id} searchable={(r) => r.name} defaultSort={{ key: 'at', dir: 'desc' }} empty={<EmptyState title="No reports yet" description="Pick a report type above to generate your first export." />} />
      <p className="mt-3 text-xs text-slate-500">Report files are deleted {REPORT_TTL_DAYS} days after they are generated. Use “Regenerate” to create a fresh copy with the same settings.</p>

      <GenerateDrawer type={open} onClose={() => setOpen(null)} onDone={reload} />
      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        title="Delete report?"
        message={<>“{del?.name}” will be removed permanently.</>}
        confirmLabel="Delete"
        onConfirm={async () => {
          await reportsApi.remove(del!.id);
          setDel(null);
          toast.success('Report deleted');
          reload();
        }}
      />
    </>
  );
}

function GenerateDrawer({ type, onClose, onDone }: { type: ReportType | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const products = useApi(() => productsApi.list());
  const competitors = useApi(() => competitorsApi.list());
  const categories = useApi(() => productsApi.categories());
  const [name, setName] = useState('');
  const [format, setFormat] = useState<'CSV' | 'XLSX'>('CSV');
  const [target, setTarget] = useState('');
  const [category, setCategory] = useState('');
  const [range, setRange] = useState('30');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (type) {
      setName(`${reportTypes[type].label} — ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`);
      setTarget('');
      setErr('');
    }
  }, [type]);

  const submit = async () => {
    if (!type) return;
    if (!name.trim()) return setErr('Enter a report name.');
    if ((type === 'COMPETITOR' || type === 'HISTORY') && !target) return setErr(type === 'COMPETITOR' ? 'Choose a competitor.' : 'Choose a product.');
    setBusy(true);
    await reportsApi.generate({ name: name.trim(), type, format });
    setBusy(false);
    toast.info('Report queued — it will be ready in a few seconds');
    onDone();
    onClose();
  };

  return (
    <Drawer
      open={!!type}
      onClose={onClose}
      title={type ? `Generate ${reportTypes[type].label.toLowerCase()}` : ''}
      description={type ? reportTypes[type].description : ''}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} icon={<FileSpreadsheet className="h-4 w-4" />} onClick={submit}>Generate report</Button></>}
    >
      <div className="space-y-4">
        <Field label="Report name" required><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        {type === 'COMPETITOR' && (
          <Field label="Competitor" required>
            <Select value={target} onChange={(e) => setTarget(e.target.value)} options={[{ value: '', label: 'Choose competitor…' }, ...(competitors.data ?? []).map((c) => ({ value: c.id, label: c.name }))]} />
          </Field>
        )}
        {type === 'HISTORY' && (
          <Field label="Product" required>
            <Select value={target} onChange={(e) => setTarget(e.target.value)} options={[{ value: '', label: 'Choose product…' }, ...(products.data ?? []).map((p) => ({ value: p.id, label: p.name }))]} />
          </Field>
        )}
        {(type === 'COMPARISON' || type === 'CHANGES') && (
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)} options={[{ value: '', label: 'All categories' }, ...(categories.data ?? []).map((c) => ({ value: c, label: c }))]} />
          </Field>
        )}
        {(type === 'HISTORY' || type === 'CHANGES') && (
          <Field label="Period">
            <Select value={range} onChange={(e) => setRange(e.target.value)} options={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }]} />
          </Field>
        )}
        <Field label="Format">
          <RadioCards value={format} onChange={setFormat} options={[{ value: 'CSV', label: 'CSV', description: 'Opens anywhere' }, { value: 'XLSX', label: 'Excel', description: 'Formatted workbook' }]} />
        </Field>
        {err && <p className="text-sm text-rose-600">{err}</p>}
      </div>
    </Drawer>
  );
}
