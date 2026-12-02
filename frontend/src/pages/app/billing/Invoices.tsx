import { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { Banner, Button, DataTable, FilterSelect, PageHeader, type Column } from '@/components/ui';
import { notifyDataChanged } from '@/components/layout/AppLayout';
import { ApiError, billingApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { date, downloadCsv, money } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import type { Payment } from '@/types';
import { paymentColumns } from './BillingOverview';

export default function Invoices() {
  useDocumentTitle('Invoices');
  const toast = useToast();
  const { data, loading, error, refetch, reload } = useApi(() => billingApi.payments());
  const [status, setStatus] = useState('');
  const [retrying, setRetrying] = useState<string | null>(null);
  const rows = (data ?? []).filter((p) => !status || p.status === status);
  const total = rows.filter((p) => p.status === 'PAID').reduce((a, p) => a + p.amount, 0);
  const failed = (data ?? []).filter((p) => p.status === 'FAILED');

  const retry = async (p: Payment) => {
    setRetrying(p.id);
    try {
      await billingApi.retryPayment(p.id);
      toast.success('Payment successful', `${p.invoiceNumber} is now paid.`);
      notifyDataChanged();
      reload();
    } catch (e) {
      toast.error('Payment failed', e instanceof ApiError ? e.message : 'Please try again.');
    } finally {
      setRetrying(null);
    }
  };

  const columns: Column<Payment>[] = [
    ...paymentColumns,
    {
      key: 'retry', header: '', cell: (p) => p.status === 'FAILED' ? (
        <Button size="xs" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={retrying === p.id} onClick={() => retry(p)}>Retry payment</Button>
      ) : null,
    },
  ];

  return (
    <>
      <PageHeader
        title="Invoices"
        breadcrumbs={[{ label: 'Billing', to: '/app/billing' }, { label: 'Invoices' }]}
        subtitle={`Total paid: ${money(total)}`}
        actions={<Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => downloadCsv('invoices.csv', [['Invoice', 'Date', 'Plan', 'Amount', 'Status'], ...rows.map((p) => [p.invoiceNumber, date(p.date), p.plan, p.amount, p.status])])}>Export CSV</Button>}
      />
      {failed.length > 0 && (
        <div className="mb-6">
          <Banner tone="red" title={`${failed.length} unpaid invoice${failed.length > 1 ? 's' : ''}`} action={<Button size="sm" variant="outline" onClick={() => billingApi.portal().then((r) => window.open(r.url, '_blank', 'noopener'))}>Update payment method</Button>}>
            Retry the payment below, or update your card first if it has expired.
          </Banner>
        </div>
      )}
      <DataTable
        rows={data ? rows : null}
        loading={loading}
        error={error}
        onRetry={refetch}
        columns={columns}
        rowKey={(p) => p.id}
        searchable={(p) => p.invoiceNumber + p.plan}
        defaultSort={{ key: 'date', dir: 'desc' }}
        filters={<FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: '', label: 'All statuses' }, { value: 'PAID', label: 'Paid' }, { value: 'FAILED', label: 'Failed' }, { value: 'REFUNDED', label: 'Refunded' }, { value: 'PENDING', label: 'Pending' }]} />}
      />
    </>
  );
}
