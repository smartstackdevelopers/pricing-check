import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertOctagon, DollarSign, Globe2, LifeBuoy, RefreshCw, Users, Building2, TrendingDown } from 'lucide-react';
import { Button, Card, ErrorState, PageHeader, PageLoader, StatCard, StatusPill } from '@/components/ui';
import { SimpleBarChart, TrendAreaChart } from '@/components/charts';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { compactMoney, date, num } from '@/lib/utils';

export default function Overview() {
  useDocumentTitle('Admin overview');
  const { data, loading, error, refetch, reload } = useApi(() => adminApi.overview());
  const [updatedAt, setUpdatedAt] = useState(() => new Date());

  // Auto-refresh every 60 s while the tab is visible (spec: admin overview).
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      reload();
      setUpdatedAt(new Date());
    };
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, [reload]);

  if (loading) return <PageLoader />;
  if (error || !data) return <Card><ErrorState onRetry={refetch} /></Card>;
  const r = data.revenue;
  const growth = r.length > 1 ? (((r[r.length - 1]!.mrr - r[r.length - 2]!.mrr) / r[r.length - 2]!.mrr) * 100).toFixed(1) : '0';

  return (
    <>
      <PageHeader
        title="Platform overview"
        subtitle={`Business and system health · ${date(new Date().toISOString())}`}
        actions={
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">Updated {updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · auto-refresh 60s</span>
            <Button size="sm" variant="outline" icon={<RefreshCw className="h-4 w-4" />} onClick={() => { reload(); setUpdatedAt(new Date()); }}>Refresh</Button>
          </div>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="MRR" value={compactMoney(data.mrr)} color="green" icon={<DollarSign className="h-4 w-4" />} hint={<><span className="font-semibold text-green-600">+{growth}%</span> vs last month</>} to="/admin/payments" />
        <StatCard label="Active subscriptions" value={num(data.activeSubs)} color="indigo" icon={<Building2 className="h-4 w-4" />} hint={`${data.trialing} trialing`} to="/admin/subscriptions" />
        <StatCard label="Customers" value={num(data.customers)} color="blue" icon={<Users className="h-4 w-4" />} to="/admin/users" />
        <StatCard label="Monthly churn" value={`${data.churn}%`} color="amber" icon={<TrendingDown className="h-4 w-4" />} />
        <StatCard label="Monitored URLs" value={num(data.monitoredUrls)} color="teal" icon={<Globe2 className="h-4 w-4" />} to="/admin/monitoring" />
        <StatCard label="Check success rate (24h)" value={`${data.successRate}%`} color={data.successRate < 95 ? 'red' : 'green'} icon={<Activity className="h-4 w-4" />} to="/admin/monitoring" />
        <StatCard label="Failed jobs (24h)" value={num(data.failedJobs24h)} color="red" icon={<AlertOctagon className="h-4 w-4" />} to="/admin/jobs" />
        <StatCard label="Open tickets" value={data.openTickets} color="orange" icon={<LifeBuoy className="h-4 w-4" />} to="/admin/support" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Monthly recurring revenue" subtitle="Last 12 months">
          <TrendAreaChart data={data.revenue} xKey="month" isDate={false} series={[{ key: 'mrr', name: 'MRR', color: '#16A34A' }]} />
        </Card>
        <Card title="New vs churned" subtitle="Subscriptions per month">
          <SimpleBarChart data={data.revenue.slice(-6)} xKey="month" bars={[{ key: 'newSubs', name: 'New', color: '#4F46E5' }, { key: 'churned', name: 'Churned', color: '#E11D48' }]} />
        </Card>
        <Card title="Queue health" action={<Link to="/admin/jobs" className="link text-sm">Jobs</Link>} padded={false}>
          <div className="scrollbar-thin overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50"><tr><th className="th">Queue</th><th className="th text-right">Waiting</th><th className="th text-right">Active</th><th className="th text-right">Failed</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.queues.map((q) => (
                <tr key={q.name}>
                  <td className="td font-mono text-xs font-semibold">{q.name}</td>
                  <td className="td nums text-right">{num(q.waiting)}</td>
                  <td className="td nums text-right">{q.active}</td>
                  <td className="td nums text-right text-rose-600">{q.failed}</td>
                  <td className="td"><StatusPill status={q.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </Card>
        <Card title="Top failing domains" action={<Link to="/admin/failed-urls" className="link text-sm">Failed URLs</Link>} padded={false}>
          <ul className="divide-y divide-slate-100">
            {data.failingDomains.map((d) => (
              <li key={d.domain} className="flex items-center justify-between px-5 py-3 text-sm">
                <div><p className="font-medium text-slate-900">{d.domain}</p><p className="font-mono text-[11px] text-slate-500">{d.error}</p></div>
                <span className="nums font-semibold text-rose-600">{num(d.failures)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Recent signups" action={<Link to="/admin/organizations" className="link text-sm">All</Link>} padded={false}>
          <ul className="divide-y divide-slate-100">
            {data.recentSignups.map((o) => (
              <li key={o.id}>
                <Link to={`/admin/organizations/${o.id}`} className="flex items-center justify-between px-5 py-3 text-sm hover:bg-slate-50">
                  <div><p className="font-medium text-slate-900">{o.name}</p><p className="text-xs text-slate-500">{o.plan} · {date(o.createdAt)}</p></div>
                  <StatusPill status={o.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
