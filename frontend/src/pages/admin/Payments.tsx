import { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { Button, ConfirmDialog, DataTable, FilterSelect, PageHeader, StatCard, StatusPill, type Column } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { date, downloadCsv, money } from '@/lib/utils';
import { usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Payment } from '@/types';

export default function Payments() {
  useDocumentTitle('Payments');
  const toast = useToast();
  const { isSuperAdmin } = usePermissions();
  const { data, loading, error, refetch, reload } = useApi(() => adminApi.payments());
  const [status, setStatus] = useState('');
  const [refund, setRefund] = useState<Payment | null>(null);
  const [busy, setBusy] = useState(false);
  const all = data ?? [];
  const rows = all.filter((p) => !status || p.status === status);
  const sum = (s: Payment['status']) => all.filter((p) => p.status === s).reduce((a, p) => a + p.amount, 0);

  const cols: Column<Payment>[] = [
    { key: 'inv', header: 'Invoice', sortValue: (p) => p.invoiceNumber, cell: (p) => <span className="font-mono text-xs font-semibold">{p.invoiceNumber}</span> },
    { key: 'org', header: 'Organization', sortValue: (p) => p.organization, cell: (p) => <span className="font-medium text-slate-900">{p.organization}</span> },
    { key: 'plan', header: 'Plan', cell: (p) => p.plan },
    { key: 'amount', header: 'Amount', sortValue: (p) => p.amount, cell: (p) => <span className="nums font-semibold">{money(p.amount, p.currency)}</span> },
    { key: 'method', header: 'Method', cell: (p) => <span className="text-xs text-slate-600">{p.method}</span> },
    { key: 'date', header: 'Date', sortValue: (p) => p.date, cell: (p) => <span className="text-xs text-slate-500">{date(p.date)}</span> },
    { key: 'status', header: 'Status', cell: (p) => <StatusPill status={p.status} /> },
    { key: 'a', header: '', cell: (p) => isSuperAdmin && p.status === 'PAID' && <Button size="xs" variant="outline" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setRefund(p)}>Refund</Button> },
  ];

  return (
    <>
      <PageHeader title="Payments" subtitle="All invoices processed through Stripe." actions={<Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => downloadCsv('payments.csv', [['Invoice', 'Organization', 'Plan', 'Amount', 'Status', 'Date'], ...rows.map((p) => [p.invoiceNumber, p.organization, p.plan, p.amount, p.status, date(p.date)])])}>Export</Button>} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard loading={loading} label="Collected" value={money(sum('PAID'))} color="green" />
        <StatCard loading={loading} label="Failed" value={money(sum('FAILED'))} color="red" hint={`${all.filter((p) => p.status === 'FAILED').length} payments`} />
        <StatCard loading={loading} label="Refunded" value={money(sum('REFUNDED'))} color="purple" />
        <StatCard loading={loading} label="Pending" value={money(sum('PENDING'))} color="amber" />
      </div>
      <DataTable
        rows={data ? rows : null}
        loading={loading}
        error={error}
        onRetry={refetch}
        columns={cols}
        rowKey={(p) => p.id}
        searchable={(p) => p.invoiceNumber + p.organization}
        defaultSort={{ key: 'date', dir: 'desc' }}
        filters={<FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: '', label: 'All statuses' }, { value: 'PAID', label: 'Paid' }, { value: 'FAILED', label: 'Failed' }, { value: 'REFUNDED', label: 'Refunded' }, { value: 'PENDING', label: 'Pending' }]} />}
      />
      <ConfirmDialog
        open={!!refund}
        loading={busy}
        onClose={() => setRefund(null)}
        title={`Refund ${refund && money(refund.amount)}?`}
        message={<>Invoice <b>{refund?.invoiceNumber}</b> for {refund?.organization} is refunded in full through Stripe. This cannot be undone.</>}
        confirmLabel="Issue refund"
        onConfirm={async () => {
          setBusy(true);
          await adminApi.refund(refund!.id);
          setBusy(false);
          setRefund(null);
          toast.success('Refund issued');
          reload();
        }}
      />
    </>
  );
}
