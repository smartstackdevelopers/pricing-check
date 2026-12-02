import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, Field, Input, PageHeader, Select, Skeleton, type Column } from '@/components/ui';
import { MY_COLOR, PriceLineChart, SERIES_COLORS } from '@/components/charts';
import { competitorProductsApi, productsApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, date, downloadCsv, money } from '@/lib/utils';

type Interval = 'daily' | 'weekly' | 'monthly';

export default function PriceHistory() {
  useDocumentTitle('Price history');
  const [params, setParams] = useSearchParams();
  const products = useApi(() => productsApi.list());
  const productId = params.get('product') ?? products.data?.[0]?.id ?? '';
  const [preset, setPreset] = useState('90');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [interval, setInterval] = useState<Interval>('daily');
  const [hidden, setHidden] = useState<string[]>([]);

  const days = useMemo(() => {
    if (preset !== 'custom') return Number(preset);
    if (!from) return 90;
    return Math.max(2, Math.ceil((Date.now() - new Date(from).getTime()) / 86400000) + 1);
  }, [preset, from]);

  const history = useApi(() => (productId ? productsApi.history(productId, days) : Promise.resolve([])), [productId, days]);
  const cps = useApi(() => (productId ? competitorProductsApi.forProduct(productId) : Promise.resolve([])), [productId]);
  useEffect(() => setHidden([]), [productId]);

  const product = products.data?.find((p) => p.id === productId);

  const seriesAll = useMemo(
    () => [
      { key: 'own', name: 'My store', color: MY_COLOR, width: 3 },
      ...(cps.data ?? []).filter((c) => c.monitoringStatus !== 'PENDING').map((c, i) => ({ key: c.competitorId, name: c.competitor.name, color: SERIES_COLORS[(i + 1) % SERIES_COLORS.length]! })),
    ],
    [cps.data],
  );

  const data = useMemo(() => {
    let rows = history.data ?? [];
    if (preset === 'custom' && to) rows = rows.filter((r) => new Date(r.date as string) <= new Date(to + 'T23:59:59'));
    if (interval === 'daily') return rows;
    const bucket = (d: Date) => (interval === 'weekly' ? `${d.getFullYear()}-W${Math.ceil(((d.getTime() - new Date(d.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7)}` : `${d.getFullYear()}-${d.getMonth()}`);
    const groups = new Map<string, Record<string, number | string>[]>();
    rows.forEach((r) => {
      const k = bucket(new Date(r.date as string));
      groups.set(k, [...(groups.get(k) ?? []), r]);
    });
    return [...groups.values()].map((g) => {
      const out: Record<string, number | string> = { date: g[0]!.date };
      Object.keys(g[0]!).filter((k) => k !== 'date').forEach((k) => {
        const vals = g.map((x) => x[k] as number).filter((v) => v !== undefined);
        out[k] = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100;
      });
      return out;
    });
  }, [history.data, interval, preset, to]);

  const stats = seriesAll.map((s) => {
    const vals = data.map((r) => r[s.key] as number).filter((v) => typeof v === 'number');
    let changes = 0;
    for (let i = 1; i < vals.length; i++) if (vals[i] !== vals[i - 1]) changes++;
    return { ...s, min: vals.length ? Math.min(...vals) : null, max: vals.length ? Math.max(...vals) : null, avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null, current: vals.length ? vals[vals.length - 1]! : null, changes };
  });

  const records = useMemo(() => {
    const out: { id: string; date: string; source: string; price: number; prev: number | null; color: string }[] = [];
    seriesAll.forEach((s) => {
      let prev: number | null = null;
      data.forEach((r, i) => {
        const v = r[s.key] as number | undefined;
        if (v === undefined) return;
        if (prev === null || v !== prev || i === data.length - 1) out.push({ id: `${s.key}-${i}`, date: r.date as string, source: s.name, price: v, prev, color: s.color });
        prev = v;
      });
    });
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }, [data, seriesAll]);

  const cols: Column<(typeof records)[number]>[] = [
    { key: 'date', header: 'Date', sortValue: (r) => r.date, cell: (r) => date(r.date) },
    { key: 'source', header: 'Source', sortValue: (r) => r.source, cell: (r) => <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />{r.source}</span> },
    { key: 'price', header: 'Price', sortValue: (r) => r.price, cell: (r) => <span className="nums font-semibold">{money(r.price)}</span> },
    {
      key: 'chg', header: 'Change', cell: (r) => {
        if (r.prev === null || r.prev === r.price) return <span className="text-slate-400">—</span>;
        const c = ((r.price - r.prev) / r.prev) * 100;
        return <span className={cn('nums text-xs font-semibold', c > 0 ? 'text-rose-600' : 'text-green-600')}>{c > 0 ? '+' : ''}{c.toFixed(1)}%</span>;
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="Price history"
        subtitle="Analyze how prices moved over time."
        actions={<Button variant="outline" icon={<Download className="h-4 w-4" />} disabled={!data.length} onClick={() => downloadCsv(`price-history-${product?.sku ?? 'product'}.csv`, [['Date', ...seriesAll.map((s) => s.name)], ...data.map((r) => [date(r.date as string), ...seriesAll.map((s) => r[s.key] as number)])])}>Export</Button>}
      />
      <Card className="mb-6">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <Field label="Product" className="xl:col-span-2">
            <Select value={productId} onChange={(e) => setParams({ product: e.target.value })}>
              {products.data?.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
            </Select>
          </Field>
          <Field label="Date range">
            <Select value={preset} onChange={(e) => setPreset(e.target.value)} options={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: '180', label: 'Last 6 months' }, { value: '365', label: 'Last 12 months' }, { value: 'custom', label: 'Custom range' }]} />
          </Field>
          <Field label="Interval">
            <Select value={interval} onChange={(e) => setInterval(e.target.value as Interval)} options={[{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly (avg)' }, { value: 'monthly', label: 'Monthly (avg)' }]} />
          </Field>
          {preset === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="From"><Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></Field>
              <Field label="To"><Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></Field>
            </div>
          )}
        </div>
      </Card>

      {!productId && !products.loading ? (
        <Card><EmptyState title="No products yet" description="Add a product to see its price history." action={<Button to="/app/products/new">Add product</Button>} /></Card>
      ) : (
        <>
          <Card className="mb-6" title={product?.name ?? '…'} subtitle="Click a series below to show or hide it">
            {history.loading ? <Skeleton className="h-[360px]" /> : <PriceLineChart data={data} series={seriesAll.filter((s) => !hidden.includes(s.key))} height={360} target={product?.targetPrice} />}
          </Card>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((s) => (
              <button
                key={s.key}
                onClick={() => setHidden((h) => (h.includes(s.key) ? h.filter((x) => x !== s.key) : [...h, s.key]))}
                className={cn('card p-4 text-left transition hover:shadow-md', hidden.includes(s.key) && 'opacity-40')}
              >
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-900"><span className="h-3 w-3 rounded-full" style={{ background: s.color }} />{s.name}</p>
                <div className="mt-3 grid grid-cols-2 gap-y-1 text-xs">
                  <span className="text-slate-500">Current</span><span className="nums text-right font-semibold">{money(s.current)}</span>
                  <span className="text-slate-500">Min</span><span className="nums text-right text-green-700">{money(s.min)}</span>
                  <span className="text-slate-500">Max</span><span className="nums text-right text-rose-700">{money(s.max)}</span>
                  <span className="text-slate-500">Average</span><span className="nums text-right">{money(s.avg)}</span>
                  <span className="text-slate-500">Changes</span><span className="nums text-right">{s.changes}</span>
                </div>
              </button>
            ))}
          </div>
          <h2 className="mb-3 text-lg font-semibold">Price change records</h2>
          <DataTable rows={records} loading={history.loading} columns={cols} rowKey={(r) => r.id} searchable={(r) => r.source} pageSize={12} defaultSort={{ key: 'date', dir: 'desc' }} />
        </>
      )}
    </>
  );
}
