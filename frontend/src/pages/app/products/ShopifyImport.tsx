import { useState } from 'react';
import { CheckCircle2, ShoppingBag } from 'lucide-react';
import { Badge, Button, Card, Field, Input } from '@/components/ui';
import { ApiError, productsApi, shopifyApi } from '@/lib/api';
import { cn, money } from '@/lib/utils';
import type { ShopifyProduct } from '@/types';

type Row = ShopifyProduct & { alreadyImported: boolean };

/**
 * Shopify import (feature flag "shopify", beta).
 * Real flow: Connect → Shopify OAuth → back here with the product list. Mocked as a direct fetch.
 */
export function ShopifyImport({ remaining, onImported, onLimit }: { remaining: number; onImported: (count: number) => void; onLimit: (msg: string) => void }) {
  const [shop, setShop] = useState('');
  const [err, setErr] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);

  const connect = async () => {
    setErr('');
    setConnecting(true);
    try {
      const r = await shopifyApi.connect(shop);
      setConnected(r.shop);
      setRows(r.products);
      setSelected(r.products.filter((p) => !p.alreadyImported).map((p) => p.id));
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not connect to Shopify');
    } finally {
      setConnecting(false);
    }
  };

  const importable = rows.filter((r) => !r.alreadyImported);
  const allSelected = importable.length > 0 && importable.every((r) => selected.includes(r.id));

  const runImport = async () => {
    setImporting(true);
    try {
      const picked = rows.filter((r) => selected.includes(r.id));
      const res = await productsApi.import(
        picked.map((p) => ({ name: p.title, sku: p.sku, category: p.productType, sellingPrice: p.price, currency: 'USD', productUrl: p.url, description: '', status: 'ACTIVE' as const })),
      );
      onImported(res.imported);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PLAN_LIMIT_REACHED') onLimit(`${e.message} You can import ${Math.max(0, remaining)} more.`);
      else setErr('Import failed. Please try again.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <Card
      className="mb-6"
      title={<span className="flex items-center gap-2"><ShoppingBag className="h-4 w-4 text-green-600" /> Import from Shopify <Badge tone="blue">Beta</Badge></span>}
      subtitle={connected ? `Connected to ${connected}` : 'Pull products, prices and URLs straight from your Shopify store.'}
      padded={!connected}
    >
      {!connected ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <Field label="Store address" error={err} className="flex-1">
            <Input value={shop} onChange={(e) => setShop(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && connect()} placeholder="mystore.myshopify.com" invalid={!!err} />
          </Field>
          <Button className="sm:mt-6" loading={connecting} onClick={connect}>Connect store</Button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-2.5 text-sm">
            <label className="flex items-center gap-2 font-medium text-slate-700">
              <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-primary-600" checked={allSelected} onChange={() => setSelected(allSelected ? [] : importable.map((r) => r.id))} />
              Select all ({importable.length})
            </label>
            <button className="text-xs text-slate-500 underline" onClick={() => { setConnected(null); setRows([]); }}>Disconnect</button>
          </div>
          <ul className="scrollbar-thin max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {rows.map((r) => (
              <li key={r.id}>
                <label className={cn('flex items-center gap-3 px-5 py-2.5 text-sm', r.alreadyImported ? 'opacity-60' : 'cursor-pointer hover:bg-slate-50')}>
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300 text-primary-600"
                    disabled={r.alreadyImported}
                    checked={selected.includes(r.id)}
                    onChange={() => setSelected((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-slate-900">{r.title}</span>
                    <span className="text-xs text-slate-500"><span className="font-mono">{r.sku}</span> · {r.productType}</span>
                  </span>
                  {r.alreadyImported ? <Badge tone="green"><CheckCircle2 className="h-3 w-3" /> Already added</Badge> : <span className="nums font-semibold">{money(r.price)}</span>}
                </label>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4">
            <span className="text-xs text-slate-500">{err || (selected.length > remaining ? `Only ${remaining} more fit in your plan.` : `${selected.length} selected`)}</span>
            <Button loading={importing} disabled={!selected.length} onClick={runImport}>Import {selected.length} products</Button>
          </div>
        </>
      )}
    </Card>
  );
}
