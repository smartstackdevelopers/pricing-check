import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CreditCard, ExternalLink, FileText, RotateCcw, XCircle } from 'lucide-react';
import { Badge, Banner, Button, Card, ConfirmDialog, DataTable, KeyValue, PageHeader, PageLoader, StatusPill, UsageMeter, type Column } from '@/components/ui';
import { planPrice } from '@/components/PlanCard';
import { notifyDataChanged } from '@/components/layout/AppLayout';
import { billingApi, productsApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { date, money } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import type { Payment } from '@/types';

export const paymentColumns: Column<Payment>[] = [
  { key: 'inv', header: 'Invoice', sortValue: (p) => p.invoiceNumber, cell: (p) => <span className="font-mono text-xs font-semibold text-slate-900">{p.invoiceNumber}</span> },
  { key: 'date', header: 'Date', sortValue: (p) => p.date, cell: (p) => date(p.date) },
  { key: 'plan', header: 'Plan', cell: (p) => p.plan },
  { key: 'amount', header: 'Amount', sortValue: (p) => p.amount, cell: (p) => <span className="nums font-semibold">{money(p.amount, p.currency)}</span> },
  { key: 'method', header: 'Method', cell: (p) => <span className="text-xs text-slate-600">{p.method}</span> },
  { key: 'status', header: 'Status', cell: (p) => <StatusPill status={p.status} /> },
  { key: 'pdf', header: '', cell: (p) => <Button size="xs" variant="ghost" icon={<FileText className="h-3.5 w-3.5" />} onClick={() => window.alert(`Invoice ${p.invoiceNumber} PDF would open from Stripe.`)}>PDF</Button> },
];

export default function BillingOverview() {
  useDocumentTitle('Billing');
  const toast = useToast();
  const sub = useApi(() => billingApi.subscription());
  const usage = useApi(() => productsApi.usage());
  const payments = useApi(() => billingApi.payments());
  const [cancel, setCancel] = useState(false);
  const [busy, setBusy] = useState(false);

  if (sub.loading || !sub.data) return <PageLoader />;
  const { subscription: s, plan } = sub.data;
  const price = planPrice(plan, s.cycle);

  const openPortal = async () => {
    setBusy(true);
    const r = await billingApi.portal();
    setBusy(false);
    toast.info(`Redirecting to secure billing portal… (${new URL(r.url).host})`);
  };

  return (
    <>
      <PageHeader title="Billing" subtitle="Your plan, usage and invoices." actions={<Button variant="outline" icon={<ExternalLink className="h-4 w-4" />} loading={busy} onClick={openPortal}>Manage in Stripe</Button>} />
      {s.status === 'PAST_DUE' && <div className="mb-6"><Banner tone="red" title="Your last payment failed">Update your payment method to keep monitoring running.</Banner></div>}
      {s.cancelAtPeriodEnd && (
        <div className="mb-6">
          <Banner tone="amber" title={`Your plan ends on ${date(s.currentPeriodEnd)}`} action={<Button size="sm" variant="outline" icon={<RotateCcw className="h-4 w-4" />} onClick={async () => { await billingApi.resume(); toast.success('Subscription resumed'); sub.reload(); notifyDataChanged(); }}>Resume plan</Button>}>
            Monitoring stops after this date. You can resume any time before then.
          </Banner>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Current plan" action={<StatusPill status={s.status} />}>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-2xl font-bold text-slate-900">{plan.name} <Badge tone="indigo" className="ml-1 align-middle">{s.cycle === 'YEARLY' ? 'Yearly' : 'Monthly'}</Badge></p>
              <p className="mt-1 text-sm text-slate-500">{plan.description}</p>
              <p className="nums mt-3 text-3xl font-extrabold text-slate-900">{price === null ? 'Custom' : `$${price}`}<span className="text-sm font-medium text-slate-500"> / month</span></p>
            </div>
            <div className="flex flex-col gap-2 sm:items-end">
              <Button icon={<ArrowUpRight className="h-4 w-4" />} to="/app/billing/plans">Change plan</Button>
              {!s.cancelAtPeriodEnd && <Button variant="ghost" icon={<XCircle className="h-4 w-4" />} onClick={() => setCancel(true)}>Cancel subscription</Button>}
            </div>
          </div>
          <div className="mt-6 border-t border-slate-100 pt-5">
            <KeyValue
              cols={3}
              items={[
                { label: s.cancelAtPeriodEnd ? 'Ends on' : 'Next renewal', value: date(s.currentPeriodEnd) },
                { label: 'Check frequency', value: `Every ${plan.checkIntervalHours} hours` },
                { label: 'History kept', value: plan.historyDays ? `${plan.historyDays} days` : 'Unlimited' },
              ]}
            />
          </div>
        </Card>
        <Card title="Usage">
          {usage.data && (
            <div className="space-y-5">
              <UsageMeter label="Products" used={usage.data.products} limit={usage.data.productLimit} />
              <UsageMeter label="Competitor URLs" used={usage.data.urls} limit={usage.data.urlLimit} />
              {usage.data.productLimit && usage.data.products / usage.data.productLimit >= 0.8 && (
                <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">You are close to your plan limit. <Link to="/app/billing/plans" className="font-semibold underline">Upgrade</Link> to add more products.</p>
              )}
            </div>
          )}
        </Card>
        <Card title="Payment method">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-14 items-center justify-center rounded-md bg-slate-900 text-white"><CreditCard className="h-5 w-5" /></span>
            <div><p className="font-semibold text-slate-900">{s.paymentMethod}</p><p className="text-xs text-slate-500">Card details are stored securely by Stripe</p></div>
          </div>
          <Button className="mt-4" variant="outline" size="sm" onClick={openPortal}>Update payment method</Button>
        </Card>
        <Card className="lg:col-span-2" title="Recent payments" action={<Link to="/app/billing/invoices" className="link text-sm">View all</Link>} padded={false}>
          <DataTable rows={payments.data?.slice(0, 5) ?? null} loading={payments.loading} columns={paymentColumns} rowKey={(p) => p.id} pageSize={5} dense />
        </Card>
      </div>
      <ConfirmDialog
        open={cancel}
        onClose={() => setCancel(false)}
        title="Cancel subscription?"
        message={<>Your plan stays active until <b>{date(s.currentPeriodEnd)}</b>. After that, monitoring stops and your data is kept for 30 days.</>}
        confirmLabel="Cancel at period end"
        onConfirm={async () => {
          await billingApi.cancel();
          setCancel(false);
          toast.success('Subscription will cancel at period end');
          sub.reload();
          notifyDataChanged();
        }}
      />
    </>
  );
}
