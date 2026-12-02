import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ExternalLink, Pause, Pencil, Play, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  Badge, Breadcrumbs, Button, Card, ConfirmDialog, EmptyState, ErrorState, KeyValue, Menu, PageLoader, PriceChange, Skeleton, StatusPill, Tabs,
} from '@/components/ui';
import { ComparisonBars, MY_COLOR, PriceLineChart, SERIES_COLORS, ordinal } from '@/components/charts';
import { UpgradeModal } from '@/components/UpgradeModal';
import { notifyDataChanged } from '@/components/layout/AppLayout';
import { alertsApi, competitorProductsApi, productsApi, type CompetitorProductRow } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, date, money, timeAgo } from '@/lib/utils';
import { usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { AddUrlModal } from '../competitors/AddUrlModal';
import { alertMeta } from '../alerts/alertMeta';
import { ProductThumb } from './ProductsList';

type Tab = 'overview' | 'competitors' | 'history' | 'alerts';

export default function ProductDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { canEdit } = usePermissions();
  const [params, setParams] = useSearchParams();
  const product = useApi(() => productsApi.get(id), [id]);
  const cps = useApi(() => competitorProductsApi.forProduct(id), [id]);
  const [days, setDays] = useState(30);
  const history = useApi(() => productsApi.history(id, days), [id, days]);
  const alerts = useApi(() => alertsApi.list(), [id]);
  const [tab, setTab] = useState<Tab>('overview');
  const [addOpen, setAddOpen] = useState(params.get('add') === '1');
  const [checking, setChecking] = useState<string | null>(null);
  const [removeUrl, setRemoveUrl] = useState<CompetitorProductRow | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [limitMsg, setLimitMsg] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState<Record<string, number>>({});
  useDocumentTitle(product.data?.name ?? 'Product');

  useEffect(() => {
    if (params.get('add')) {
      params.delete('add');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // refresh pending URLs (first check runs in background)
  useEffect(() => {
    if (!cps.data?.some((c) => c.monitoringStatus === 'PENDING')) return;
    const t = setInterval(() => cps.reload(), 2500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cps.data]);

  const series = useMemo(
    () => [
      { key: 'own', name: 'My store', color: MY_COLOR, width: 3 },
      ...(cps.data ?? []).filter((c) => c.monitoringStatus !== 'PENDING').map((c, i) => ({ key: c.competitorId, name: c.competitor.name, color: SERIES_COLORS[(i + 1) % SERIES_COLORS.length]! })),
    ],
    [cps.data],
  );

  const stats = useMemo(() => {
    const h = history.data ?? [];
    const vals = h.flatMap((r) => Object.entries(r).filter(([k]) => k.startsWith('cmp_')).map(([, v]) => v as number));
    if (!vals.length) return null;
    return { min: Math.min(...vals), max: Math.max(...vals), avg: vals.reduce((a, b) => a + b, 0) / vals.length };
  }, [history.data]);

  if (product.loading) return <PageLoader />;
  if (product.error || !product.data) return <Card><ErrorState message="This product could not be found. It may have been deleted." onRetry={() => nav('/app/products')} /></Card>;
  const p = product.data;
  const productAlerts = (alerts.data ?? []).filter((a) => a.productId === id);

  const checkNow = async (cp: CompetitorProductRow) => {
    const until = cooldown[cp.id];
    if (until && until > Date.now()) return toast.info('Please wait', `You can check this URL again in ${Math.ceil((until - Date.now()) / 60000)} min.`);
    setChecking(cp.id);
    try {
      const r = await competitorProductsApi.checkNow(cp.id);
      toast.success('Price checked', `${cp.competitor.name}: ${money(r.currentPrice)}`);
      setCooldown({ ...cooldown, [cp.id]: Date.now() + 10 * 60_000 });
      cps.reload();
      product.reload();
    } finally {
      setChecking(null);
    }
  };

  const checkAll = async () => {
    setChecking('all');
    await Promise.all((cps.data ?? []).map((c) => competitorProductsApi.checkNow(c.id)));
    setChecking(null);
    toast.success('All competitor prices refreshed');
    cps.reload();
    product.reload();
  };

  const urlTable = (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-100 text-sm">
        <thead className="bg-slate-50/80">
          <tr><th className="th">Competitor</th><th className="th">URL</th><th className="th text-right">Price</th><th className="th text-right">vs me</th><th className="th">Stock</th><th className="th">Last check</th><th className="th">Status</th><th className="th" /></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {cps.loading && !cps.data && Array.from({ length: 3 }).map((_, i) => <tr key={i}><td colSpan={8} className="td"><Skeleton className="h-6" /></td></tr>)}
          {[...(cps.data ?? [])].sort((a, b) => (b.monitoringStatus === 'FAILING' ? 1 : 0) - (a.monitoringStatus === 'FAILING' ? 1 : 0)).map((c) => (
            <tr key={c.id}>
              <td className="td font-semibold text-slate-900">{c.competitor.name}</td>
              <td className="td max-w-[220px]">
                <a href={c.url} target="_blank" rel="noreferrer noopener" className="flex items-center gap-1 truncate text-xs text-primary-600 hover:underline">
                  <span className="truncate">{c.url.replace(/^https?:\/\/(www\.)?/, '')}</span><ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </td>
              <td className="td nums text-right font-semibold text-slate-900">
                {money(c.currentPrice)}
                {c.previousPrice !== null && c.previousPrice !== c.currentPrice && <span className="block text-[11px] font-normal text-slate-400 line-through">{money(c.previousPrice)}</span>}
              </td>
              <td className="td text-right">{c.diff === null ? '—' : <span className={cn('nums text-xs font-semibold', c.diff < 0 ? 'text-rose-600' : c.diff > 0 ? 'text-green-600' : 'text-slate-500')}>{c.diff > 0 ? '+' : ''}{c.diff.toFixed(1)}%</span>}</td>
              <td className="td"><StatusPill status={c.availability} /></td>
              <td className="td whitespace-nowrap text-xs text-slate-500" title={c.lastCheckedAt ?? ''}>{timeAgo(c.lastCheckedAt)}</td>
              <td className="td">
                <span title={c.lastError ? `${c.lastError} · ${c.consecutiveFailures} consecutive failures` : undefined}><StatusPill status={c.monitoringStatus} /></span>
                {c.lastError && <span className="mt-0.5 block font-mono text-[10px] text-rose-600">{c.lastError}</span>}
              </td>
              <td className="td text-right">
                {canEdit && (
                  <div className="flex items-center justify-end gap-1">
                    <Button size="xs" variant="ghost" loading={checking === c.id} icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => checkNow(c)}>Check</Button>
                    <Menu
                      items={[
                        c.monitoringStatus === 'PAUSED'
                          ? { label: 'Resume', icon: <Play className="h-4 w-4" />, onClick: async () => { await competitorProductsApi.setStatus(c.id, 'ACTIVE'); cps.reload(); } }
                          : { label: 'Pause', icon: <Pause className="h-4 w-4" />, onClick: async () => { await competitorProductsApi.setStatus(c.id, 'PAUSED'); cps.reload(); } },
                        { label: 'Open competitor page', icon: <ExternalLink className="h-4 w-4" />, onClick: () => window.open(c.url, '_blank', 'noopener') },
                        'divider',
                        { label: 'Remove URL', icon: <Trash2 className="h-4 w-4" />, danger: true, onClick: () => setRemoveUrl(c) },
                      ]}
                    />
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {cps.data && cps.data.length === 0 && (
        <EmptyState
          title="No competitors tracked yet"
          description="Add the URL of this product on a competitor’s store. We’ll check its price automatically."
          action={canEdit && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)}>Add competitor URL</Button>}
        />
      )}
    </div>
  );

  const historyChart = (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {[7, 30, 90, 180].map((d) => (
          <button key={d} onClick={() => setDays(d)} className={cn('rounded-md px-3 py-1 text-xs font-semibold', days === d ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>{d}d</button>
        ))}
        {stats && (
          <div className="ml-auto flex gap-2">
            <Badge tone="green">Min {money(stats.min)}</Badge>
            <Badge tone="red">Max {money(stats.max)}</Badge>
            <Badge tone="gray">Avg {money(stats.avg)}</Badge>
          </div>
        )}
      </div>
      {history.loading ? <Skeleton className="h-[320px]" /> : <PriceLineChart data={history.data ?? []} series={series} height={320} target={p.targetPrice} currency={p.currency} />}
    </>
  );

  return (
    <>
      <Breadcrumbs items={[{ label: 'Products', to: '/app/products' }, { label: p.name }]} />
      <div className="mb-6 card p-5">
        <div className="flex flex-col gap-5 md:flex-row md:items-center">
          {p.imageUrl ? <img src={p.imageUrl} alt="" className="h-20 w-20 rounded-xl object-cover" /> : <div className="[&>span]:h-20 [&>span]:w-20 [&>span]:text-2xl"><ProductThumb name={p.name} /></div>}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">{p.name}</h1>
              <StatusPill status={p.status} />
            </div>
            <p className="mt-1 text-sm text-slate-500"><span className="font-mono">{p.sku}</span> · {p.category}{p.productUrl && <> · <a className="link" href={p.productUrl} target="_blank" rel="noreferrer noopener">View on my store</a></>}</p>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <span>My price <b className="nums text-slate-900">{money(p.sellingPrice, p.currency)}</b></span>
              <span>Target <b className="nums text-slate-900">{money(p.targetPrice ?? null)}</b></span>
              <span>Lowest competitor <b className="nums text-green-700">{money(p.lowest)}</b></span>
              <span>Position <b className="text-slate-900">{p.position === 'NO_DATA' ? '—' : `${ordinal(p.rank)} of ${p.of}`}</b></span>
            </div>
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" icon={<Pencil className="h-4 w-4" />} to={`/app/products/${p.id}/edit`}>Edit</Button>
              <Button variant="success" loading={checking === 'all'} icon={<RefreshCw className="h-4 w-4" />} onClick={checkAll} disabled={!cps.data?.length}>Check now</Button>
              <Menu items={[{ label: 'Delete product', icon: <Trash2 className="h-4 w-4" />, danger: true, onClick: () => setDeleteOpen(true) }]} />
            </div>
          )}
        </div>
      </div>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        className="mb-6"
        tabs={[
          { value: 'overview', label: 'Overview' },
          { value: 'competitors', label: 'Competitors', count: cps.data?.length },
          { value: 'history', label: 'Price history' },
          { value: 'alerts', label: 'Alerts', count: productAlerts.length },
        ]}
      />

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-2">
            <Card title="Price comparison" subtitle="Cheapest, highest and your position in the market">
              {cps.loading && !cps.data ? <Skeleton className="h-48" /> : (
                <ComparisonBars
                  currency={p.currency}
                  items={[
                    { name: 'My store', price: p.sellingPrice, isMe: true },
                    ...(cps.data ?? []).map((c) => ({ name: c.competitor.name, price: c.currentPrice, outOfStock: c.availability === 'OUT_OF_STOCK' })),
                  ]}
                />
              )}
            </Card>
            <Card title={`Price history (${days} days)`}>{historyChart}</Card>
          </div>
          <Card title="Competitor URLs" padded={false} action={canEdit && <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)}>Add competitor URL</Button>}>
            {urlTable}
          </Card>
        </div>
      )}

      {tab === 'competitors' && (
        <Card title="Competitor URLs" subtitle="Failing URLs are pinned to the top" padded={false} action={canEdit && <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)}>Add competitor URL</Button>}>
          {urlTable}
        </Card>
      )}

      {tab === 'history' && (
        <div className="space-y-6">
          <Card title="Price history">{historyChart}</Card>
          <Card title="Product details">
            <KeyValue cols={3} items={[
              { label: 'Created', value: date(p.createdAt) },
              { label: 'Currency', value: p.currency },
              { label: 'Competitors tracked', value: p.competitorCount },
              { label: 'Highest competitor', value: money(p.highest) },
              { label: 'Lowest competitor', value: money(p.lowest) },
              { label: 'Out of stock at', value: `${p.outOfStock} competitor(s)` },
            ]} />
          </Card>
        </div>
      )}

      {tab === 'alerts' && (
        <Card padded={false} title="Alerts for this product">
          {productAlerts.length === 0 ? (
            <EmptyState title="No alerts yet" description="Alerts appear here when a competitor changes price or stock." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {productAlerts.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                  <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', alertMeta[a.type].bg)}>{alertMeta[a.type].icon}</span>
                  <div className="flex-1">
                    <p className="text-sm text-slate-900">{a.message}</p>
                    <p className="text-xs text-slate-500">{timeAgo(a.createdAt)}</p>
                  </div>
                  {a.oldValue !== undefined && <span className="nums text-sm"><span className="text-slate-400 line-through">{money(a.oldValue)}</span> → <b>{money(a.newValue)}</b></span>}
                  <PriceChange value={a.changePercent} showZero={false} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <AddUrlModal open={addOpen} onClose={() => setAddOpen(false)} productId={p.id} productName={p.name} onAdded={() => { cps.reload(); product.reload(); }} onLimit={setLimitMsg} />
      <UpgradeModal open={!!limitMsg} onClose={() => setLimitMsg(null)} message={limitMsg ?? undefined} />
      <ConfirmDialog
        open={!!removeUrl}
        onClose={() => setRemoveUrl(null)}
        title="Remove competitor URL?"
        message={<>We’ll stop tracking <b>{removeUrl?.competitor.name}</b> for this product. Existing history is kept.</>}
        confirmLabel="Remove"
        onConfirm={async () => {
          await competitorProductsApi.remove(removeUrl!.id);
          setRemoveUrl(null);
          toast.success('URL removed');
          notifyDataChanged();
          cps.reload();
          product.reload();
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete product?"
        message={<>“{p.name}” and its {p.competitorCount} competitor URLs will stop being monitored.</>}
        confirmLabel="Delete product"
        onConfirm={async () => {
          await productsApi.remove([p.id]);
          toast.success('Product deleted');
          notifyDataChanged();
          nav('/app/products');
        }}
      />
    </>
  );
}
