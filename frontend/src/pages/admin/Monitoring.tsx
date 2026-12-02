import { Activity, CheckCircle2, Gauge, XCircle } from 'lucide-react';
import { Card, DataTable, ErrorState, PageHeader, PageLoader, StatCard } from '@/components/ui';
import { DonutChart, Legend2, SimpleBarChart, TrendAreaChart } from '@/components/charts';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, num } from '@/lib/utils';
import { Link } from 'react-router-dom';

/** Domains below this success rate are highlighted red (spec: admin module 7). */
const LOW_SUCCESS = 85;

export default function Monitoring() {
  useDocumentTitle('Monitoring');
  const { data, loading, error, refetch } = useApi(() => adminApi.monitoring());
  if (loading) return <PageLoader />;
  if (error || !data) return <Card><ErrorState onRetry={refetch} /></Card>;
  const last = data.series[data.series.length - 1]!;
  const avgMs = Math.round(data.domains.reduce((a, d) => a + d.avgMs, 0) / data.domains.length);

  return (
    <>
      <PageHeader title="Monitoring" subtitle="Price-check volume, success rate and per-domain performance." />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Checks today" value={num(last.checks)} color="indigo" icon={<Activity className="h-4 w-4" />} />
        <StatCard label="Success rate" value={`${last.success}%`} color={last.success < 95 ? 'amber' : 'green'} icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard label="Failed checks" value={num(last.failed)} color="red" icon={<XCircle className="h-4 w-4" />} />
        <StatCard label="Avg check time" value={`${(avgMs / 1000).toFixed(1)}s`} color="teal" icon={<Gauge className="h-4 w-4" />} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Checks per day" subtitle="Last 14 days">
          <SimpleBarChart data={data.series} xKey="day" stacked bars={[{ key: 'checks', name: 'Checks', color: '#4F46E5' }, { key: 'failed', name: 'Failed', color: '#E11D48' }]} valueFormat={(v) => num(v)} />
        </Card>
        <Card title="Extraction method" subtitle="Share of successful checks">
          <DonutChart data={data.methods} center={{ value: '100%', label: 'of checks' }} />
          <div className="mt-4"><Legend2 items={data.methods.map((m) => ({ ...m, value: `${m.value}%` }))} /></div>
        </Card>
        <Card className="lg:col-span-3" title="Success rate trend">
          <TrendAreaChart data={data.series} xKey="day" isDate={false} valuePrefix="" height={220} series={[{ key: 'success', name: 'Success %', color: '#16A34A' }]} />
        </Card>
      </div>
      <h2 className="mb-3 mt-8 text-lg font-semibold">Performance by domain</h2>
      <DataTable
        rows={data.domains}
        rowKey={(d) => d.domain}
        searchable={(d) => d.domain}
        defaultSort={{ key: 'success', dir: 'asc' }}
        columns={[
          { key: 'domain', header: 'Domain', sortValue: (d) => d.domain, cell: (d) => <Link to={`/admin/failed-urls?domain=${encodeURIComponent(d.domain)}`} className={cn('font-medium hover:underline', d.success < LOW_SUCCESS ? 'text-rose-700' : 'text-slate-900')} title="Show failed URLs for this domain">{d.domain}</Link> },
          { key: 'urls', header: 'URLs', sortValue: (d) => d.urls, cell: (d) => <span className="nums">{num(d.urls)}</span> },
          { key: 'checks', header: 'Checks (24h)', sortValue: (d) => d.checks, cell: (d) => <span className="nums">{num(d.checks)}</span> },
          {
            key: 'success', header: 'Success', sortValue: (d) => d.success, cell: (d) => (
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-20 rounded-full bg-slate-100"><div className={cn('h-full rounded-full', d.success < LOW_SUCCESS ? 'bg-rose-500' : d.success < 95 ? 'bg-amber-500' : 'bg-green-500')} style={{ width: `${d.success}%` }} /></div>
                <span className={cn('nums text-xs font-semibold', d.success < LOW_SUCCESS ? 'text-rose-600' : 'text-slate-700')}>{d.success}%</span>
              </div>
            ),
          },
          { key: 'ms', header: 'Avg time', sortValue: (d) => d.avgMs, cell: (d) => <span className="nums text-xs">{(d.avgMs / 1000).toFixed(1)}s</span> },
          { key: 'err', header: 'Main error', cell: (d) => <span className="font-mono text-xs text-slate-600">{d.mainError}</span> },
        ]}
      />
    </>
  );
}
