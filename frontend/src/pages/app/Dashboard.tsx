import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, Package, PackageX, Store, TrendingDown, TrendingUp, XCircle } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, PriceChange, Skeleton, StatCard } from '@/components/ui';
import { TrendAreaChart } from '@/components/charts';
import { alertsApi, dashboardApi, productsApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, money, timeAgo } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { usePlatform } from '@/context/PlatformContext';
import { alertMeta } from './alerts/alertMeta';

const ranges = [
  { v: 7, l: '7 days' },
  { v: 30, l: '30 days' },
  { v: 90, l: '90 days' },
];

export default function Dashboard() {
  useDocumentTitle('Dashboard');
  const { status: platform } = usePlatform();
  const { user } = useAuth();
  const nav = useNavigate();
  const [days, setDays] = useState(30);
  const summary = useApi(() => dashboardApi.summary());
  const trends = useApi(() => dashboardApi.trends(days), [days]);
  const changes = useApi(() => dashboardApi.recentChanges(8));
  const alerts = useApi(() => alertsApi.list());
  const products = useApi(() => productsApi.list());
  const s = summary.data;

  const isEmpty = products.data && products.data.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${user?.name.split(' ')[0]}`}
        subtitle={
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" />
            Last successful monitoring: {s ? timeAgo(s.lastSuccessfulCheck) : '…'}
          </span>
        }
        actions={
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {ranges.map((r) => (
              <button key={r.v} onClick={() => setDays(r.v)} className={cn('rounded-md px-3 py-1.5 text-xs font-semibold', days === r.v ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-50')}>
                {r.l}
              </button>
            ))}
          </div>
        }
      />

      {isEmpty && <FirstRun />}

      {summary.error ? (
        <Card><ErrorState message={summary.error} onRetry={summary.refetch} /></Card>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
          <StatCard loading={!s} label="Tracked products" value={s?.trackedProducts} color="indigo" icon={<Package className="h-4 w-4" />} to="/app/products" />
          <StatCard loading={!s} label="Competitors" value={s?.competitors} color="teal" icon={<Store className="h-4 w-4" />} to="/app/competitors" />
          <StatCard loading={!s} label="Price increases" value={s?.increases} color="red" icon={<TrendingUp className="h-4 w-4" />} to="/app/alerts?type=PRICE_INCREASE" hint="competitor URLs" />
          <StatCard loading={!s} label="Price decreases" value={s?.decreases} color="green" icon={<TrendingDown className="h-4 w-4" />} to="/app/alerts?type=PRICE_DECREASE" hint="competitor URLs" />
          <StatCard loading={!s} label="Out of stock" value={s?.outOfStock} color="amber" icon={<PackageX className="h-4 w-4" />} to="/app/products?stock=out" hint="at competitors" />
          <StatCard loading={!s} label="Failed checks" value={s?.failing} color="slate" icon={<XCircle className="h-4 w-4" />} to="/app/products?monitoring=failing" hint="need attention" />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Price trend" subtitle="Average of your price vs competitor average and lowest competitor price">
          {trends.loading ? (
            <Skeleton className="h-[300px]" />
          ) : trends.error ? (
            <ErrorState onRetry={trends.refetch} />
          ) : (
            <TrendAreaChart
              data={trends.data ?? []}
              height={300}
              series={[
                { key: 'myAvg', name: 'My avg price', color: '#4F46E5', width: 3 },
                { key: 'compAvg', name: 'Competitor avg', color: '#EA580C' },
                { key: 'lowestAvg', name: 'Lowest competitor avg', color: '#16A34A', dashed: true },
              ]}
            />
          )}
        </Card>

        <Card title="Recent alerts" action={<Link to="/app/alerts" className="link text-sm">View all</Link>} padded={false}>
          {alerts.loading ? (
            <div className="space-y-3 p-5">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : (alerts.data ?? []).length === 0 ? (
            <EmptyState title="You are all caught up" description="No alerts yet." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {alerts.data!.slice(0, 6).map((a) => {
                const m = alertMeta[a.type];
                return (
                  <li key={a.id}>
                    <button
                      className={cn('flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-slate-50', !a.isRead && 'bg-primary-50/30')}
                      onClick={async () => {
                        await alertsApi.markRead(a.id);
                        nav(`/app/products/${a.productId}`);
                      }}
                    >
                      <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', m.bg)}>{m.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-900">{a.productName}</span>
                        <span className="block truncate text-xs text-slate-500">{a.message}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        {a.changePercent !== undefined && <PriceChange value={a.changePercent} />}
                        <span className="block text-[11px] text-slate-400">{timeAgo(a.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Recent price changes" action={<Button size="sm" variant="ghost" to="/app/comparison" iconRight={<ArrowRight className="h-3.5 w-3.5" />}>Comparison</Button>} padded={false}>
          <div className="scrollbar-thin overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-sm">
              <thead className="bg-slate-50/80"><tr><th className="th">Product</th><th className="th">Competitor</th><th className="th text-right">Old</th><th className="th text-right">New</th><th className="th text-right">Change</th><th className="th">Checked</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {changes.loading && Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={6} className="td"><Skeleton className="h-5" /></td></tr>)}
                {changes.data?.map((c) => (
                  <tr key={c.id} className="cursor-pointer hover:bg-slate-50" onClick={() => nav(`/app/products/${c.productId}`)}>
                    <td className="td max-w-[220px] truncate font-medium text-slate-900">{c.product.name}</td>
                    <td className="td text-slate-600">{c.competitor.name}</td>
                    <td className="td nums text-right text-slate-400 line-through">{money(c.previousPrice)}</td>
                    <td className="td nums text-right font-semibold text-slate-900">{money(c.currentPrice)}</td>
                    <td className="td text-right"><PriceChange value={c.change} /></td>
                    <td className="td whitespace-nowrap text-xs text-slate-500">{timeAgo(c.lastCheckedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Market position" subtitle="Where your prices sit vs competitors">
          {!s ? (
            <Skeleton className="h-40" />
          ) : (
            <div className="space-y-4">
              {[
                { l: 'You are the cheapest', v: s.cheapest, c: 'bg-green-500', t: 'green' as const },
                { l: 'In the middle', v: s.middle, c: 'bg-amber-500', t: 'amber' as const },
                { l: 'You are most expensive', v: s.expensive, c: 'bg-rose-500', t: 'red' as const },
              ].map((r) => {
                const total = s.cheapest + s.middle + s.expensive || 1;
                return (
                  <div key={r.l}>
                    <div className="flex justify-between text-sm"><span className="text-slate-600">{r.l}</span><Badge tone={r.t}>{r.v} products</Badge></div>
                    <div className="mt-1.5 h-2 rounded-full bg-slate-100"><div className={cn('h-full rounded-full', r.c)} style={{ width: `${(r.v / total) * 100}%` }} /></div>
                  </div>
                );
              })}
              {platform.flags.analytics ? (
                <Button variant="outline" block size="sm" to="/app/analytics">Open analytics</Button>
              ) : (
                <Button variant="outline" block size="sm" to="/app/comparison">Open price comparison</Button>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function FirstRun() {
  const items = [
    { done: false, label: 'Add your first product', to: '/app/products/new' },
    { done: false, label: 'Add a competitor URL', to: '/app/products' },
    { done: false, label: 'Choose which alerts you receive', to: '/app/alerts/settings' },
  ];
  return (
    <Card>
      <div className="flex flex-col gap-6 md:flex-row md:items-center">
        <div className="flex-1">
          <h2 className="text-lg font-bold">Let’s get your first prices in</h2>
          <p className="text-sm text-slate-500">Complete these steps to start monitoring competitors.</p>
        </div>
        <ul className="flex-1 space-y-2">
          {items.map((i) => (
            <li key={i.label}>
              <Link to={i.to} className="flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-primary-700">
                {i.done ? <CheckCircle2 className="h-5 w-5 text-green-600" /> : <Circle className="h-5 w-5 text-slate-300" />} {i.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
