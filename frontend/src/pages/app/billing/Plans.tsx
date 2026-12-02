import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner, Button, ConfirmDialog, PageHeader, PageLoader } from '@/components/ui';
import { CycleToggle, PlanCard, planPrice } from '@/components/PlanCard';
import { notifyDataChanged } from '@/components/layout/AppLayout';
import { ApiError, billingApi, hasAccess } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { date } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import type { Plan } from '@/types';

export default function Plans() {
  useDocumentTitle('Change plan');
  const nav = useNavigate();
  const toast = useToast();
  const plans = useApi(() => billingApi.plans());
  const sub = useApi(() => billingApi.subscription());
  const [cycle, setCycle] = useState<'MONTHLY' | 'YEARLY' | null>(null);
  const [target, setTarget] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState('');

  if (plans.loading || sub.loading || !sub.data || !plans.data) return <PageLoader />;
  const cur = sub.data.plan;
  const c = cycle ?? sub.data.subscription.cycle;
  const curPrice = planPrice(cur, sub.data.subscription.cycle) ?? 0;

  const confirm = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await billingApi.changePlan(target.id, c);
      toast.success(`You are now on ${target.name}`);
      notifyDataChanged();
      nav('/app/billing');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'DOWNGRADE_BLOCKED') setBlocked(e.message);
      else toast.error('Could not change plan');
      setTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const expired = !hasAccess(sub.data.subscription);
  const wasTrial = sub.data.subscription.status === 'TRIALING';
  const newPrice = target ? planPrice(target, c) ?? 0 : 0;
  const upgrade = newPrice > curPrice;
  const daysLeft = Math.max(0, Math.ceil((new Date(sub.data.subscription.currentPeriodEnd).getTime() - Date.now()) / 86400000));
  const prorated = Math.max(0, Math.round(((newPrice - curPrice) * daysLeft) / 30));

  return (
    <>
      <PageHeader title="Choose a plan" breadcrumbs={[{ label: 'Billing', to: '/app/billing' }, { label: 'Plans' }]} subtitle="Upgrade any time. Downgrades take effect at the end of your billing period." />
      {expired && (
        <div className="mb-6">
          <Banner tone="amber" title={wasTrial ? 'Your free trial has ended' : 'Your subscription has ended'}>
            Choose a plan to unlock your dashboard again. Your products, competitors and price history are saved, and monitoring restarts as soon as you subscribe.
          </Banner>
        </div>
      )}
      {blocked && <div className="mb-6"><Banner tone="red" title="This plan is too small for your catalog" onClose={() => setBlocked('')} action={<Button size="sm" variant="outline" to="/app/products">Manage products</Button>}>{blocked}</Banner></div>}
      <div className="mb-8 flex justify-center"><CycleToggle cycle={c} onChange={setCycle} /></div>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {plans.data.map((p) => {
          const isCurrent = p.id === cur.id && c === sub.data!.subscription.cycle;
          return (
            <PlanCard
              key={p.id}
              plan={p}
              cycle={c}
              current={p.id === cur.id}
              action={
                p.priceMonthly === null ? (
                  <Button block variant="outline" to="/contact">Contact sales</Button>
                ) : expired ? (
                  <Button block variant={p.id === cur.id ? 'primary' : 'outline'} onClick={() => setTarget(p)}>{p.id === cur.id ? 'Reactivate' : 'Choose plan'}</Button>
                ) : isCurrent ? (
                  <Button block variant="secondary" disabled>Current plan</Button>
                ) : (
                  <Button block variant={(planPrice(p, c) ?? 0) > curPrice ? 'primary' : 'outline'} onClick={() => setTarget(p)}>
                    {(planPrice(p, c) ?? 0) > curPrice ? 'Upgrade' : p.id === cur.id ? 'Switch billing cycle' : 'Downgrade'}
                  </Button>
                )
              }
            />
          );
        })}
      </div>
      <ConfirmDialog
        open={!!target}
        danger={false}
        loading={busy}
        onClose={() => setTarget(null)}
        title={expired ? `Subscribe to ${target?.name}?` : `${upgrade ? 'Upgrade' : 'Change'} to ${target?.name}?`}
        message={
          expired ? (
            <>You will be charged <b>${newPrice}/month</b> ({c === 'YEARLY' ? 'billed yearly' : 'billed monthly'}) starting today, and your dashboard unlocks right away.</>
          ) : upgrade ? (
            <>You will be charged a prorated <b>${prorated}</b> today for the remaining {daysLeft} days, then <b>${newPrice}/month</b> ({c === 'YEARLY' ? 'billed yearly' : 'billed monthly'}). New limits apply immediately.</>
          ) : (
            <>Your plan changes to {target?.name} on <b>{date(sub.data.subscription.currentPeriodEnd)}</b>. You keep your current limits until then.</>
          )
        }
        confirmLabel={expired ? 'Subscribe' : upgrade ? 'Confirm upgrade' : 'Confirm change'}
        onConfirm={confirm}
      />
    </>
  );
}
