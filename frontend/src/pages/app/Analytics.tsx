import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Sparkles } from 'lucide-react';
import { Badge, Button, Card, ErrorState, PageHeader, PageLoader, Select } from '@/components/ui';
import { DonutChart, Legend2, SimpleBarChart } from '@/components/charts';
import { analyticsApi, billingApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { usePermissions } from '@/context/AuthContext';

/** Plans that include "Advanced analytics" (see plan features). */
const PREMIUM_PLANS = ['business', 'enterprise'];

export default function Analytics() {
  useDocumentTitle('Analytics');
  const [days, setDays] = useState('30');
  const { data, loading, error, refetch } = useApi(() => analyticsApi.overview(Number(days)), [days]);
  const sub = useApi(() => billingApi.subscription());
  const premium = !!sub.data && PREMIUM_PLANS.includes(sub.data.plan.slug);
  if (loading || sub.loading) return <PageLoader />;
  if (error || !data) return <Card><ErrorState onRetry={refetch} /></Card>;
  const total = data.position.reduce((a, p) => a + p.value, 0);
  const maxGap = Math.max(...data.byCategory.map((c) => Math.abs(c.gap)), 1);
  const maxChanges = Math.max(...data.volatile.map((v) => v.changes), 1);

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle="Where you stand in the market and who moves prices the most."
        actions={<Select aria-label="Date range" value={days} onChange={(e) => setDays(e.target.value)} options={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }]} />}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Market position" subtitle="Across all monitored products">
          <DonutChart data={data.position} center={{ value: String(total), label: 'products' }} />
          <div className="mt-4"><Legend2 items={data.position.map((p) => ({ name: p.name, value: `${p.value} (${total ? Math.round((p.value / total) * 100) : 0}%)`, color: p.color }))} /></div>
        </Card>
        <Card className="lg:col-span-2" title="Competitor price activity" subtitle="Number of tracked products with a price increase or decrease (latest check)">
          <SimpleBarChart data={data.activity} xKey="name" stacked height={300} bars={[{ key: 'increases', name: 'Increases', color: '#E11D48' }, { key: 'decreases', name: 'Decreases', color: '#16A34A' }]} />
        </Card>
        <Card className="lg:col-span-2" title={<PremiumTitle>Price gap by category</PremiumTitle>} subtitle="Your average price vs the lowest competitor. Positive = you are more expensive.">
          <PremiumGate unlocked={premium}>
          <div className="space-y-3">
            {data.byCategory.sort((a, b) => b.gap - a.gap).map((c) => (
              <div key={c.category} className="grid grid-cols-[120px_1fr_64px] items-center gap-3 text-sm">
                <span className="truncate font-medium text-slate-700">{c.category}</span>
                <div className="relative h-6 rounded bg-slate-100">
                  <span className="absolute inset-y-0 left-1/2 w-px bg-slate-300" />
                  <span
                    className={cn('absolute inset-y-1 rounded', c.gap > 0 ? 'left-1/2 bg-rose-400' : 'right-1/2 bg-green-500')}
                    style={{ width: `${(Math.abs(c.gap) / maxGap) * 50}%` }}
                  />
                </div>
                <span className={cn('nums text-right font-semibold', c.gap > 0 ? 'text-rose-600' : 'text-green-600')}>{c.gap > 0 ? '+' : ''}{c.gap}%</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-between text-xs text-slate-500"><span>← cheaper than market</span><span>more expensive →</span></div>
          </PremiumGate>
        </Card>
        <Card title={<PremiumTitle>Most volatile products</PremiumTitle>} subtitle={`Competitor price changes, last ${days} days`}>
          <PremiumGate unlocked={premium}>
          <ol className="space-y-3">
            {data.volatile.map((v, i) => (
              <li key={v.id}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <Link to={`/app/products/${v.id}`} className="truncate font-medium text-slate-800 hover:text-primary-700"><span className="mr-2 text-slate-400">{i + 1}.</span>{v.name}</Link>
                  <span className="nums shrink-0 text-xs font-semibold text-slate-600">{v.changes}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-orange-500" style={{ width: `${(v.changes / maxChanges) * 100}%` }} /></div>
              </li>
            ))}
          </ol>
          </PremiumGate>
        </Card>
      </div>
    </>
  );
}

function PremiumTitle({ children }: { children: ReactNode }) {
  return <span className="flex items-center gap-2">{children}<Badge tone="purple"><Sparkles className="h-3 w-3" /> Premium</Badge></span>;
}

/** Premium widgets: blurred preview + upgrade prompt on plans without advanced analytics. */
function PremiumGate({ unlocked, children }: { unlocked: boolean; children: ReactNode }) {
  const { canManageBilling } = usePermissions();
  if (unlocked) return <>{children}</>;
  return (
    <div className="relative">
      <div aria-hidden className="pointer-events-none select-none blur-sm">{children}</div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-lg bg-white/70 p-4 text-center">
        <Lock className="h-5 w-5 text-slate-500" />
        <p className="text-sm font-semibold text-slate-900">Available on Business and Enterprise</p>
        {canManageBilling ? <Button size="sm" to="/app/billing/plans">Upgrade plan</Button> : <p className="text-xs text-slate-500">Ask your workspace owner to upgrade.</p>}
      </div>
    </div>
  );
}
