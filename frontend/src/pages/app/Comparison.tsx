import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Info, Scale, TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import { Button, Card, EmptyState, ErrorState, FilterSelect, Input, PageHeader, Skeleton, StatCard, StatusPill } from '@/components/ui';
import { comparisonApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, downloadCsv, money } from '@/lib/utils';
import { ordinal } from '@/components/charts';

export default function Comparison() {
  useDocumentTitle('Price comparison');
  const nav = useNavigate();
  const { data, loading, error, refetch } = useApi(() => comparisonApi.matrix());
  const [category, setCategory] = useState('');
  const [position, setPosition] = useState('');
  const [competitor, setCompetitor] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'gap' | 'name'>('gap');

  const comps = useMemo(() => (data?.competitors ?? []).filter((c) => !competitor || c.id === competitor), [data, competitor]);
  const rows = useMemo(() => {
    let r = data?.rows ?? [];
    if (category) r = r.filter((x) => x.category === category);
    if (position) r = r.filter((x) => x.position === position);
    if (competitor) r = r.filter((x) => x.prices[competitor]);
    if (q) r = r.filter((x) => (x.name + x.sku).toLowerCase().includes(q.toLowerCase()));
    const gap = (x: (typeof r)[number]) => (x.lowest ? (x.sellingPrice - x.lowest) / x.lowest : -999);
    return [...r].sort((a, b) => (sort === 'gap' ? gap(b) - gap(a) : a.name.localeCompare(b.name)));
  }, [data, category, position, competitor, q, sort]);

  const all = data?.rows ?? [];
  const withData = all.filter((r) => r.lowest !== null);
  const avgGap = withData.length ? withData.reduce((a, r) => a + ((r.sellingPrice - r.lowest!) / r.lowest!) * 100, 0) / withData.length : 0;
  const cats = [...new Set(all.map((r) => r.category))].sort();

  const exportCsv = () =>
    downloadCsv('price-comparison.csv', [
      ['Product', 'SKU', 'My price', ...comps.map((c) => c.name), 'Lowest', 'Highest', 'Position'],
      ...rows.map((r) => [r.name, r.sku, r.sellingPrice, ...comps.map((c) => r.prices[c.id]?.price ?? ''), r.lowest, r.highest, r.position]),
    ]);

  return (
    <>
      <PageHeader title="Price comparison" subtitle="Your prices against every competitor, side by side." actions={<Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>Export</Button>} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard loading={loading} label="I am cheapest" value={all.filter((r) => r.position === 'CHEAPEST').length} color="green" icon={<Trophy className="h-4 w-4" />} hint="products" />
        <StatCard loading={loading} label="In the middle" value={all.filter((r) => r.position === 'MIDDLE').length} color="amber" icon={<Scale className="h-4 w-4" />} hint="products" />
        <StatCard loading={loading} label="I am most expensive" value={all.filter((r) => r.position === 'MOST_EXPENSIVE').length} color="red" icon={<TrendingUp className="h-4 w-4" />} hint="products" />
        <StatCard loading={loading} label="Avg gap vs lowest" value={`${avgGap > 0 ? '+' : ''}${avgGap.toFixed(1)}%`} color="indigo" icon={<TrendingDown className="h-4 w-4" />} hint="above lowest competitor" />
      </div>
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-3 lg:flex-row lg:items-center">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search product…" className="lg:max-w-xs" aria-label="Search" />
          <div className="flex flex-wrap gap-2">
            <FilterSelect label="Category" value={category} onChange={setCategory} options={[{ value: '', label: 'All categories' }, ...cats.map((c) => ({ value: c, label: c }))]} />
            <FilterSelect label="Competitor" value={competitor} onChange={setCompetitor} options={[{ value: '', label: 'All competitors' }, ...(data?.competitors ?? []).map((c) => ({ value: c.id, label: c.name }))]} />
            <FilterSelect label="Position" value={position} onChange={setPosition} options={[{ value: '', label: 'Any position' }, { value: 'CHEAPEST', label: 'Cheapest' }, { value: 'MIDDLE', label: 'Middle' }, { value: 'MOST_EXPENSIVE', label: 'Most expensive' }]} />
            <FilterSelect label="Sort" value={sort} onChange={(v) => setSort(v as 'gap' | 'name')} options={[{ value: 'gap', label: 'Sort: biggest gap' }, { value: 'name', label: 'Sort: name' }]} />
          </div>
          <p className="hidden shrink-0 items-center gap-1 whitespace-nowrap text-xs text-slate-500 xl:ml-auto xl:flex"><Info className="h-3.5 w-3.5" /> <span className="inline-block h-2.5 w-2.5 rounded bg-rose-100" /> cheaper than me <span className="ml-2 inline-block h-2.5 w-2.5 rounded bg-green-100" /> more expensive</p>
        </div>
        {error ? <ErrorState onRetry={refetch} /> : loading ? <div className="space-y-2 p-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-9" />)}</div> : rows.length === 0 ? <EmptyState title="No products match" /> : (
          <div className="scrollbar-thin max-h-[70vh] overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr>
                  <th className="th sticky left-0 z-10 bg-slate-50">Product</th>
                  <th className="th text-right">My price</th>
                  {comps.map((c) => <th key={c.id} className="th text-right">{c.name}</th>)}
                  <th className="th text-right">Lowest</th>
                  <th className="th text-right">Highest</th>
                  <th className="th">Position</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="cursor-pointer hover:bg-slate-50" onClick={() => nav(`/app/products/${r.id}`)}>
                    <td className="td sticky left-0 max-w-[220px] truncate bg-white font-semibold text-slate-900">{r.name}</td>
                    <td className="td nums text-right font-bold text-sky-700">{money(r.sellingPrice)}</td>
                    {comps.map((c) => {
                      const cell = r.prices[c.id];
                      if (!cell || cell.price === null) return <td key={c.id} className="td text-right text-slate-300">—</td>;
                      const oos = cell.availability === 'OUT_OF_STOCK';
                      const diff = cell.price - r.sellingPrice;
                      return (
                        <td key={c.id} className="td p-1 text-right">
                          <span
                            title={oos ? 'Out of stock — excluded from lowest' : `${diff > 0 ? '+' : ''}${money(diff)} vs me`}
                            className={cn('nums inline-block min-w-[78px] rounded-md px-2 py-1.5', oos ? 'bg-slate-100 text-slate-400 line-through' : diff < 0 ? 'bg-rose-50 text-rose-700' : diff > 0 ? 'bg-green-50 text-green-700' : 'bg-slate-50')}
                          >
                            {money(cell.price)}
                          </span>
                        </td>
                      );
                    })}
                    <td className="td nums text-right font-semibold text-green-700">{money(r.lowest)}</td>
                    <td className="td nums text-right font-semibold text-amber-700">{money(r.highest)}</td>
                    <td className="td whitespace-nowrap">{r.position === 'NO_DATA' ? <StatusPill status="NO_DATA" /> : <span className="flex items-center gap-2"><StatusPill status={r.position} /><span className="text-xs text-slate-500">{ordinal(r.rank)} of {r.of}</span></span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Card className="mt-6" title="How positions are calculated">
        <p className="text-sm text-slate-600">We rank your selling price against the current in-stock price of every tracked competitor. Out-of-stock competitors are shown greyed out and are excluded from the lowest price and from your position.</p>
      </Card>
    </>
  );
}
