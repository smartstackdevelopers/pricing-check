import { useState } from 'react';
import { CalendarPlus, ExternalLink, RefreshCw, Ticket, XCircle } from 'lucide-react';
import { Badge, Button, DataTable, Field, FilterSelect, Menu, Modal, PageHeader, RadioCards, Select, StatCard, StatusPill, type Column } from '@/components/ui';
import { adminApi, ApiError } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { date, money } from '@/lib/utils';
import { usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { AdminSubscription } from '@/types';

export default function Subscriptions() {
  useDocumentTitle('Subscriptions');
  const toast = useToast();
  const { isSuperAdmin } = usePermissions();
  const { data, loading, error, refetch, reload } = useApi(() => adminApi.subscriptions());
  const plans = useApi(() => adminApi.plans());
  const [status, setStatus] = useState('');
  const [plan, setPlan] = useState('');
  const [modal, setModal] = useState<{ kind: 'trial' | 'plan' | 'cancel' | 'coupon'; sub: AdminSubscription } | null>(null);
  const coupons = useApi(() => adminApi.coupons());
  const [coupon, setCoupon] = useState('');
  const [couponErr, setCouponErr] = useState('');
  const [cancelWhen, setCancelWhen] = useState<'now' | 'period_end'>('period_end');
  const [days, setDays] = useState('7');
  const [newPlan, setNewPlan] = useState('');
  const [busy, setBusy] = useState(false);

  const all = data ?? [];
  const rows = all.filter((s) => (!status || s.status === status) && (!plan || s.plan === plan));

  const run = async (input: Partial<AdminSubscription>, msg: string) => {
    if (!modal) return;
    setBusy(true);
    await adminApi.updateSubscription(modal.sub.id, input);
    setBusy(false);
    setModal(null);
    toast.success(msg);
    reload();
  };

  const applyCoupon = async () => {
    if (!modal) return;
    setBusy(true);
    try {
      await adminApi.applyCoupon(modal.sub.id, coupon);
      toast.success(`${coupon} applied`, modal.sub.organization);
      setModal(null);
      reload();
    } catch (e) {
      setCouponErr(e instanceof ApiError ? e.message : 'Could not apply coupon');
    } finally {
      setBusy(false);
    }
  };

  const cancelSub = async () => {
    if (!modal) return;
    setBusy(true);
    await adminApi.cancelSubscription(modal.sub.id, cancelWhen);
    setBusy(false);
    setModal(null);
    toast.success(cancelWhen === 'now' ? 'Subscription canceled' : 'Subscription set to cancel at period end');
    reload();
  };

  const cols: Column<AdminSubscription>[] = [
    { key: 'org', header: 'Organization', sortValue: (s) => s.organization, cell: (s) => <span className="font-semibold text-slate-900">{s.organization}</span> },
    { key: 'plan', header: 'Plan', sortValue: (s) => s.plan, cell: (s) => <span>{s.plan} <Badge className="ml-1">{s.cycle === 'YEARLY' ? 'Yearly' : 'Monthly'}</Badge></span> },
    { key: 'status', header: 'Status', cell: (s) => <span className="flex items-center gap-2"><StatusPill status={s.status} />{s.cancelAtPeriodEnd && <Badge tone="amber">Cancels</Badge>}</span> },
    { key: 'mrr', header: 'MRR', sortValue: (s) => s.mrr, cell: (s) => <span className="flex items-center gap-2"><span className="nums font-semibold">{money(s.mrr)}</span>{s.coupon && <Badge tone="purple" className="font-mono">{s.coupon}</Badge>}</span> },
    { key: 'end', header: 'Period end', sortValue: (s) => s.periodEnd, cell: (s) => <span className="text-xs text-slate-500">{date(s.periodEnd)}</span> },
    {
      key: 'a', header: '', cell: (s) => isSuperAdmin && (
        <Menu items={[
          s.status === 'TRIALING' && { label: 'Extend trial', icon: <CalendarPlus className="h-4 w-4" />, onClick: () => { setDays('7'); setModal({ kind: 'trial', sub: s }); } },
          { label: 'Change plan', icon: <RefreshCw className="h-4 w-4" />, onClick: () => { setNewPlan(s.plan); setModal({ kind: 'plan', sub: s }); } },
          s.status !== 'CANCELED' && !s.coupon && { label: 'Apply coupon', icon: <Ticket className="h-4 w-4" />, onClick: () => { setCoupon(''); setCouponErr(''); setModal({ kind: 'coupon', sub: s }); } },
          { label: 'Open in Stripe', icon: <ExternalLink className="h-4 w-4" />, onClick: () => window.open(`https://dashboard.stripe.com/test/subscriptions/sub_${s.id}`, '_blank', 'noopener') },
          'divider',
          s.status !== 'CANCELED' && { label: 'Cancel subscription', icon: <XCircle className="h-4 w-4" />, danger: true, onClick: () => { setCancelWhen('period_end'); setModal({ kind: 'cancel', sub: s }); } },
        ]} />
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Subscriptions" subtitle={isSuperAdmin ? 'Plans, trials and renewals for every customer.' : 'Read-only for support admins.'} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard loading={loading} label="Active" value={all.filter((s) => s.status === 'ACTIVE').length} color="green" />
        <StatCard loading={loading} label="Trialing" value={all.filter((s) => s.status === 'TRIALING').length} color="blue" />
        <StatCard loading={loading} label="Past due" value={all.filter((s) => s.status === 'PAST_DUE').length} color="red" />
        <StatCard loading={loading} label="Cancelling" value={all.filter((s) => s.cancelAtPeriodEnd).length} color="amber" />
      </div>
      <DataTable
        rows={data ? rows : null}
        loading={loading}
        error={error}
        onRetry={refetch}
        columns={cols}
        rowKey={(s) => s.id}
        searchable={(s) => s.organization}
        defaultSort={{ key: 'mrr', dir: 'desc' }}
        filters={
          <>
            <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: '', label: 'All statuses' }, { value: 'ACTIVE', label: 'Active' }, { value: 'TRIALING', label: 'Trialing' }, { value: 'PAST_DUE', label: 'Past due' }, { value: 'CANCELED', label: 'Canceled' }]} />
            <FilterSelect label="Plan" value={plan} onChange={setPlan} options={[{ value: '', label: 'All plans' }, ...[...new Set(all.map((s) => s.plan))].map((p) => ({ value: p, label: p }))]} />
          </>
        }
      />
      <Modal
        open={modal?.kind === 'trial'}
        onClose={() => setModal(null)}
        title={`Extend trial — ${modal?.sub.organization}`}
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button loading={busy} onClick={() => { const d = new Date(modal!.sub.periodEnd); d.setDate(d.getDate() + Number(days)); run({ periodEnd: d.toISOString() }, `Trial extended by ${days} days`); }}>Extend trial</Button></>}
      >
        <Field label="Extend by"><Select value={days} onChange={(e) => setDays(e.target.value)} options={['3', '7', '14', '30'].map((d) => ({ value: d, label: `${d} days` }))} /></Field>
        <p className="mt-3 text-sm text-slate-500">Current trial ends {modal && date(modal.sub.periodEnd)}.</p>
      </Modal>
      <Modal
        open={modal?.kind === 'plan'}
        onClose={() => setModal(null)}
        title={`Change plan — ${modal?.sub.organization}`}
        description="Applied immediately in Stripe with proration."
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button loading={busy} onClick={() => { const p = plans.data?.find((x) => x.name === newPlan); run({ plan: newPlan, mrr: p?.priceMonthly ?? modal!.sub.mrr }, `Plan changed to ${newPlan}`); }}>Change plan</Button></>}
      >
        <Field label="New plan"><Select value={newPlan} onChange={(e) => setNewPlan(e.target.value)} options={(plans.data ?? []).map((p) => ({ value: p.name, label: `${p.name}${p.priceMonthly ? ` — $${p.priceMonthly}/mo` : ''}` }))} /></Field>
      </Modal>
      <Modal
        open={modal?.kind === 'coupon'}
        onClose={() => setModal(null)}
        title={`Apply coupon — ${modal?.sub.organization}`}
        description="The discount is applied in Stripe from the next invoice."
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button loading={busy} disabled={!coupon} onClick={applyCoupon}>Apply coupon</Button></>}
      >
        <Field label="Coupon" error={couponErr}>
          <Select value={coupon} onChange={(e) => { setCoupon(e.target.value); setCouponErr(''); }} options={[{ value: '', label: 'Choose a coupon…' }, ...(coupons.data ?? []).map((c) => ({ value: c.code, label: `${c.code} — ${c.percentOff}% off ${c.duration === 'forever' ? 'forever' : c.duration === 'once' ? 'next invoice' : `for ${c.months} months`}` }))]} />
        </Field>
        {modal && coupon && (
          <p className="mt-3 text-sm text-slate-600">
            New MRR: <span className="nums font-semibold">{money(Math.round(modal.sub.mrr * (1 - (coupons.data?.find((c) => c.code === coupon)?.percentOff ?? 0) / 100) * 100) / 100)}</span> (was {money(modal.sub.mrr)})
          </p>
        )}
      </Modal>
      <Modal
        open={modal?.kind === 'cancel'}
        onClose={() => setModal(null)}
        title={`Cancel ${modal?.sub.organization}'s subscription?`}
        description="The customer is notified by email."
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Keep subscription</Button><Button variant="danger" loading={busy} onClick={cancelSub}>{cancelWhen === 'now' ? 'Cancel immediately' : 'Cancel at period end'}</Button></>}
      >
        <RadioCards
          value={cancelWhen}
          onChange={setCancelWhen}
          options={[
            { value: 'period_end', label: 'At period end', description: modal ? `Access continues until ${date(modal.sub.periodEnd)}.` : '' },
            { value: 'now', label: 'Immediately', description: 'Access and monitoring stop now. No automatic refund — issue one from Payments if needed.' },
          ]}
        />
      </Modal>
    </>
  );
}
