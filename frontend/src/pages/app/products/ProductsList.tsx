import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Copy, Download, FolderInput, Pause, Pencil, Play, Plus, Trash2, Upload } from 'lucide-react';
import {
  Button, ConfirmDialog, DataTable, EmptyState, FilterSelect, Input, Menu, Modal, PageHeader, PriceChange, StatusPill, UsageMeter, type Column,
} from '@/components/ui';
import { UpgradeModal } from '@/components/UpgradeModal';
import { notifyDataChanged } from '@/components/layout/AppLayout';
import { ApiError, productsApi, type ProductRow } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { downloadCsv, money } from '@/lib/utils';
import { usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import * as db from '@/mock/seed';

export function ProductThumb({ name, url }: { name: string; url?: string }) {
  if (url) return <img src={url} alt="" className="h-10 w-10 rounded-lg object-cover" />;
  const hue = (name.charCodeAt(0) * 37 + name.length * 11) % 360;
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white" style={{ background: `hsl(${hue} 65% 52%)` }}>
      {name.slice(0, 1)}
    </span>
  );
}

export default function ProductsList() {
  useDocumentTitle('Products');
  const nav = useNavigate();
  const toast = useToast();
  const { canEdit } = usePermissions();
  const [params, setParams] = useSearchParams();
  const { data, loading, error, reload, refetch } = useApi(() => productsApi.list());
  const usage = useApi(() => productsApi.usage(), [data?.length]);
  const cats = useApi(() => productsApi.categories(), [data?.length]);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [limitMsg, setLimitMsg] = useState<string | null>(null);
  const [catModal, setCatModal] = useState(false);
  const [newCat, setNewCat] = useState('');

  const f = {
    category: params.get('category') ?? '',
    status: params.get('status') ?? '',
    position: params.get('position') ?? '',
    stock: params.get('stock') ?? '',
    monitoring: params.get('monitoring') ?? '',
  };
  const setF = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  const rows = useMemo(() => {
    let r = data ?? [];
    const q = (params.get('q') ?? '').toLowerCase();
    if (q) r = r.filter((x) => (x.name + x.sku).toLowerCase().includes(q));
    if (f.category) r = r.filter((x) => x.category === f.category);
    if (f.status) r = r.filter((x) => x.status === f.status);
    if (f.position) r = r.filter((x) => x.position === f.position);
    if (f.stock === 'out') r = r.filter((x) => x.outOfStock > 0);
    if (f.monitoring === 'failing') r = r.filter((x) => db.competitorProducts.some((c) => c.productId === x.id && c.monitoringStatus === 'FAILING'));
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, params]);

  const atLimit = usage.data && usage.data.productLimit !== null && usage.data.products >= usage.data.productLimit;
  const addProduct = () => (atLimit ? setLimitMsg(`Your ${usage.data!.plan} plan allows ${usage.data!.productLimit} products.`) : nav('/app/products/new'));

  const exportRows = (list: ProductRow[]) =>
    downloadCsv('products.csv', [
      ['Name', 'SKU', 'Category', 'My price', 'Lowest competitor', 'Highest competitor', 'Position', 'Status'],
      ...list.map((p) => [p.name, p.sku, p.category, p.sellingPrice, p.lowest, p.highest, p.position, p.status]),
    ]);

  const bulk = async (ids: string[], action: 'PAUSE' | 'RESUME') => {
    await productsApi.bulk(ids, action);
    toast.success(`${ids.length} product(s) ${action === 'PAUSE' ? 'paused' : 'resumed'}`);
    setSelected([]);
    reload();
  };

  const remove = async () => {
    if (!confirm) return;
    setBusy(true);
    await productsApi.remove(confirm);
    setBusy(false);
    toast.success(`${confirm.length} product(s) deleted`);
    setConfirm(null);
    setSelected([]);
    notifyDataChanged();
    reload();
  };

  const duplicate = async (p: ProductRow) => {
    try {
      const { id, createdAt, competitorCount, lowest, highest, position, rank, of, lastChange, outOfStock, ...rest } = p;
      await productsApi.create({ ...rest, name: `${p.name} (copy)`, sku: `${p.sku}-COPY${Math.floor(Math.random() * 99)}` });
      toast.success('Product duplicated');
      notifyDataChanged();
      reload();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PLAN_LIMIT_REACHED') setLimitMsg(e.message);
    }
  };

  const columns: Column<ProductRow>[] = [
    {
      key: 'name', header: 'Product', sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <ProductThumb name={r.name} url={r.imageUrl} />
          <div className="min-w-0">
            <p className="max-w-[240px] truncate font-semibold text-slate-900">{r.name}</p>
            <p className="font-mono text-xs text-slate-500">{r.sku} · {r.category}</p>
          </div>
        </div>
      ),
    },
    { key: 'price', header: 'My price', sortValue: (r) => r.sellingPrice, cell: (r) => <span className="nums font-semibold text-slate-900">{money(r.sellingPrice, r.currency)}</span> },
    {
      key: 'lowest', header: 'Lowest comp.', sortValue: (r) => r.lowest ?? Infinity,
      cell: (r) => (
        <div>
          <span className="nums">{money(r.lowest)}</span>
          {r.lowest !== null && <span className="block text-[11px] text-slate-500">{(((r.sellingPrice - r.lowest) / r.lowest) * 100).toFixed(1)}% gap</span>}
        </div>
      ),
    },
    { key: 'position', header: 'Position', sortValue: (r) => r.rank, cell: (r) => (r.position === 'NO_DATA' ? <StatusPill status="NO_DATA" /> : <div><StatusPill status={r.position} /><span className="mt-0.5 block text-[11px] text-slate-500">{r.rank} of {r.of}</span></div>) },
    { key: 'change', header: 'Last change', sortValue: (r) => r.lastChange ?? 0, cell: (r) => <PriceChange value={r.lastChange} /> },
    { key: 'comps', header: 'Competitors', sortValue: (r) => r.competitorCount, cell: (r) => <span className="nums">{r.competitorCount}{r.outOfStock > 0 && <span className="ml-1 text-xs text-amber-600">({r.outOfStock} OOS)</span>}</span> },
    { key: 'status', header: 'Status', sortValue: (r) => r.status, cell: (r) => <StatusPill status={r.status} /> },
    {
      key: 'actions', header: '', className: 'text-right',
      cell: (r) =>
        canEdit ? (
          <Menu
            items={[
              { label: 'Edit', icon: <Pencil className="h-4 w-4" />, onClick: () => nav(`/app/products/${r.id}/edit`) },
              { label: 'Duplicate', icon: <Copy className="h-4 w-4" />, onClick: () => duplicate(r) },
              r.status === 'ACTIVE'
                ? { label: 'Pause monitoring', icon: <Pause className="h-4 w-4" />, onClick: () => bulk([r.id], 'PAUSE') }
                : { label: 'Resume monitoring', icon: <Play className="h-4 w-4" />, onClick: () => bulk([r.id], 'RESUME') },
              'divider',
              { label: 'Delete', icon: <Trash2 className="h-4 w-4" />, danger: true, onClick: () => setConfirm([r.id]) },
            ]}
          />
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={usage.data && <span className="block w-64"><UsageMeter used={usage.data.products} limit={usage.data.productLimit} label={`${usage.data.plan} plan usage`} /></span>}
        actions={
          canEdit && (
            <>
              <Button variant="outline" icon={<Upload className="h-4 w-4" />} to="/app/products/import">Import CSV</Button>
              <Button icon={<Plus className="h-4 w-4" />} onClick={addProduct}>Add product</Button>
            </>
          )
        }
      />
      <DataTable
        rows={error ? null : rows}
        loading={loading}
        error={error}
        onRetry={refetch}
        columns={columns}
        rowKey={(r) => r.id}
        searchable={(r) => `${r.name} ${r.sku} ${r.category}`}
        searchPlaceholder="Search name or SKU…"
        onRowClick={(r) => nav(`/app/products/${r.id}`)}
        selectable={canEdit}
        selected={selected}
        onSelectedChange={setSelected}
        defaultSort={{ key: 'name', dir: 'asc' }}
        filters={
          <>
            <FilterSelect label="Category" value={f.category} onChange={(v) => setF('category', v)} options={[{ value: '', label: 'All categories' }, ...(cats.data ?? []).map((c) => ({ value: c, label: c }))]} />
            <FilterSelect label="Status" value={f.status} onChange={(v) => setF('status', v)} options={[{ value: '', label: 'All statuses' }, { value: 'ACTIVE', label: 'Active' }, { value: 'PAUSED', label: 'Paused' }]} />
            <FilterSelect label="Position" value={f.position} onChange={(v) => setF('position', v)} options={[{ value: '', label: 'Any position' }, { value: 'CHEAPEST', label: 'Cheapest' }, { value: 'MIDDLE', label: 'Middle' }, { value: 'MOST_EXPENSIVE', label: 'Most expensive' }, { value: 'NO_DATA', label: 'No data' }]} />
            <FilterSelect label="Stock" value={f.stock} onChange={(v) => setF('stock', v)} options={[{ value: '', label: 'Any stock' }, { value: 'out', label: 'Competitor out of stock' }]} />
            {(f.category || f.status || f.position || f.stock || f.monitoring || params.get('q')) && (
              <Button size="sm" variant="ghost" onClick={() => setParams({}, { replace: true })}>Clear filters</Button>
            )}
          </>
        }
        toolbarRight={<Button size="sm" variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => exportRows(rows)}>Export</Button>}
        bulkBar={(ids) => (
          <>
            <Button size="xs" variant="outline" icon={<Pause className="h-3.5 w-3.5" />} onClick={() => bulk(ids, 'PAUSE')}>Pause</Button>
            <Button size="xs" variant="outline" icon={<Play className="h-3.5 w-3.5" />} onClick={() => bulk(ids, 'RESUME')}>Resume</Button>
            <Button size="xs" variant="outline" icon={<FolderInput className="h-3.5 w-3.5" />} onClick={() => setCatModal(true)}>Category</Button>
            <Button size="xs" variant="outline" icon={<Download className="h-3.5 w-3.5" />} onClick={() => exportRows(rows.filter((r) => ids.includes(r.id)))}>Export</Button>
            <Button size="xs" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setConfirm(ids)}>Delete</Button>
          </>
        )}
        empty={
          data && data.length === 0 ? (
            <EmptyState
              title="Add your first product"
              description="Products are the items from your own store that you want to compare against competitors."
              action={canEdit && <><Button onClick={addProduct} icon={<Plus className="h-4 w-4" />}>Add product</Button><Button variant="outline" to="/app/products/import">Import CSV</Button></>}
            />
          ) : undefined
        }
        mobileCard={(r) => (
          <div className="flex items-center gap-3">
            <ProductThumb name={r.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-slate-900">{r.name}</p>
              <p className="text-xs text-slate-500">{money(r.sellingPrice)} · lowest {money(r.lowest)}</p>
            </div>
            <StatusPill status={r.position} />
          </div>
        )}
      />

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={remove}
        loading={busy}
        title={`Delete ${confirm?.length ?? 0} product(s)?`}
        message="Monitoring stops immediately. Price history is kept for 30 days and then permanently removed."
        confirmLabel="Delete"
      />
      <UpgradeModal open={!!limitMsg} onClose={() => setLimitMsg(null)} message={limitMsg ?? undefined} />
      <Modal
        open={catModal}
        onClose={() => setCatModal(false)}
        size="sm"
        title="Change category"
        footer={
          <>
            <Button variant="outline" onClick={() => setCatModal(false)}>Cancel</Button>
            <Button
              disabled={!newCat.trim()}
              onClick={async () => {
                await productsApi.bulk(selected, 'CATEGORY', newCat.trim());
                toast.success('Category updated');
                setCatModal(false);
                setSelected([]);
                setNewCat('');
                reload();
              }}
            >
              Apply to {selected.length}
            </Button>
          </>
        }
      >
        <Input list="cats" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Category name" autoFocus />
        <datalist id="cats">{cats.data?.map((c) => <option key={c} value={c} />)}</datalist>
      </Modal>
    </>
  );
}
