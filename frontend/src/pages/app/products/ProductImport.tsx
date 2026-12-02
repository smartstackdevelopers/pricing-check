import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Download, FileSpreadsheet, XCircle } from 'lucide-react';
import { Badge, Button, Card, FileDrop, PageHeader, Select, Stepper } from '@/components/ui';
import { UpgradeModal } from '@/components/UpgradeModal';
import { notifyDataChanged } from '@/components/layout/AppLayout';
import { ApiError, productsApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, downloadCsv, isValidUrl } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import { usePlatform } from '@/context/PlatformContext';
import { readXlsx } from '@/lib/xlsx';
import { ShopifyImport } from './ShopifyImport';

const FIELDS = [
  { key: 'name', label: 'Product name', required: true },
  { key: 'sku', label: 'SKU', required: false },
  { key: 'category', label: 'Category', required: false },
  { key: 'sellingPrice', label: 'Selling price', required: true },
  { key: 'currency', label: 'Currency', required: false },
  { key: 'targetPrice', label: 'Target price', required: false },
  { key: 'productUrl', label: 'Product URL', required: false },
] as const;
type FieldKey = (typeof FIELDS)[number]['key'];

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

export default function ProductImport() {
  useDocumentTitle('Import products');
  const nav = useNavigate();
  const toast = useToast();
  const usage = useApi(() => productsApi.usage());
  const { status: platform } = usePlatform();
  const [step, setStep] = useState(0);
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [data, setData] = useState<string[][]>([]);
  const [map, setMap] = useState<Record<FieldKey, string>>({} as Record<FieldKey, string>);
  const [importing, setImporting] = useState(false);
  const [limitMsg, setLimitMsg] = useState<string | null>(null);
  const [result, setResult] = useState<number | null>(null);

  const onFile = async (f: File) => {
    const isXlsx = /\.xlsx$/i.test(f.name);
    if (!isXlsx && !/\.(csv|txt)$/i.test(f.name)) {
      return toast.error('Please upload a .csv or .xlsx file', /\.xls$/i.test(f.name) ? 'Old .xls files: open in Excel and “Save as” .xlsx or CSV.' : undefined);
    }
    let rows: string[][];
    try {
      rows = isXlsx ? await readXlsx(f) : parseCsv(await f.text());
    } catch (e) {
      return toast.error('Could not read the file', e instanceof Error ? e.message : undefined);
    }
    if (rows.length < 2) return toast.error('The file has no data rows');
    if (rows.length > 2001) return toast.error('Too many rows', 'Maximum 2,000 products per import.');
    setFileName(f.name);
    setHeaders(rows[0]!);
    setData(rows.slice(1));
    const auto = {} as Record<FieldKey, string>;
    FIELDS.forEach((fd) => {
      const idx = rows[0]!.findIndex((h) => h.toLowerCase().replace(/[^a-z]/g, '').includes(fd.label.toLowerCase().replace(/[^a-z]/g, '').replace('product', '')) || h.toLowerCase() === fd.key.toLowerCase());
      if (idx >= 0) auto[fd.key] = String(idx);
    });
    setMap(auto);
    setStep(1);
  };

  const validated = useMemo(() => {
    return data.map((r, i) => {
      const get = (k: FieldKey) => (map[k] !== undefined && map[k] !== '' ? (r[Number(map[k])] ?? '').trim() : '');
      const errs: string[] = [];
      const name = get('name');
      const price = Number(get('sellingPrice').replace(/[^0-9.]/g, ''));
      if (name.length < 2) errs.push('Name missing');
      if (!(price > 0)) errs.push('Invalid price');
      const url = get('productUrl');
      if (url && !isValidUrl(url)) errs.push('Invalid URL');
      const target = get('targetPrice') ? Number(get('targetPrice').replace(/[^0-9.]/g, '')) : undefined;
      return {
        line: i + 2,
        errs,
        product: { name, sku: get('sku'), category: get('category') || 'Uncategorized', sellingPrice: price, currency: get('currency') || 'USD', targetPrice: target, productUrl: url || undefined, description: '', status: 'ACTIVE' as const },
      };
    });
  }, [data, map]);
  const valid = validated.filter((v) => v.errs.length === 0);
  const invalid = validated.filter((v) => v.errs.length > 0);
  const remaining = usage.data?.productLimit === null ? Infinity : (usage.data?.productLimit ?? 0) - (usage.data?.products ?? 0);

  const runImport = async () => {
    setImporting(true);
    try {
      const r = await productsApi.import(valid.map((v) => v.product));
      setResult(r.imported);
      setStep(3);
      notifyDataChanged();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PLAN_LIMIT_REACHED') setLimitMsg(`${e.message} You can import ${Math.max(0, remaining)} more.`);
      else toast.error('Import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <>
      <PageHeader title="Import products" subtitle="Add many products at once from a CSV or Excel file." breadcrumbs={[{ label: 'Products', to: '/app/products' }, { label: 'Import' }]} />
      <div className="card mb-6 p-5"><Stepper steps={['Upload', 'Map columns', 'Preview & validate', 'Import']} current={step} /></div>

      {step === 0 && platform.flags.shopify && (
        <ShopifyImport
          remaining={remaining}
          onImported={(n) => { setResult(n); setData([]); setStep(3); notifyDataChanged(); }}
          onLimit={setLimitMsg}
        />
      )}
      {step === 0 && (
        <Card title={platform.flags.shopify ? 'Or upload a CSV file' : 'Upload your file'} action={<Button size="sm" variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => downloadCsv('products-template.csv', [['Product name', 'SKU', 'Category', 'Selling price', 'Currency', 'Target price', 'Product URL'], ['Wireless Earbuds Pro X', 'AUD-1000', 'Audio', '100', 'USD', '95', 'https://mystore.com/p/earbuds']])}>Download template</Button>}>
          <FileDrop accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onFile={onFile} hint="CSV or Excel (.xlsx) · max 5 MB · up to 2,000 rows" />
          {usage.data && <p className="mt-4 text-sm text-slate-500">Your {usage.data.plan} plan lets you import <b>{remaining === Infinity ? 'unlimited' : remaining}</b> more products.</p>}
        </Card>
      )}

      {step === 1 && (
        <Card title="Map your columns" subtitle={<span className="flex items-center gap-1"><FileSpreadsheet className="h-3.5 w-3.5" /> {fileName} · {data.length} rows</span>}>
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map((fd) => (
              <div key={fd.key} className="flex items-center gap-3">
                <span className="w-36 text-sm font-medium text-slate-700">{fd.label}{fd.required && <span className="text-rose-500"> *</span>}</span>
                <Select value={map[fd.key] ?? ''} onChange={(e) => setMap({ ...map, [fd.key]: e.target.value })}>
                  <option value="">— Don’t import —</option>
                  {headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                </Select>
              </div>
            ))}
          </div>
          <div className="mt-6 flex justify-between">
            <Button variant="outline" onClick={() => setStep(0)}>Back</Button>
            <Button disabled={!map.name || !map.sellingPrice} onClick={() => setStep(2)}>Preview</Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card title="Preview & validate" action={<div className="flex gap-2"><Badge tone="green">{valid.length} valid</Badge>{invalid.length > 0 && <Badge tone="red">{invalid.length} with errors</Badge>}</div>} padded={false}>
          <div className="scrollbar-thin max-h-[420px] overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="sticky top-0 bg-slate-50"><tr><th className="th">Row</th><th className="th">Name</th><th className="th">SKU</th><th className="th">Category</th><th className="th">Price</th><th className="th">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {validated.slice(0, 200).map((v) => (
                  <tr key={v.line} className={cn(v.errs.length && 'bg-rose-50/60')}>
                    <td className="td text-xs text-slate-500">{v.line}</td>
                    <td className="td font-medium">{v.product.name || '—'}</td>
                    <td className="td font-mono text-xs">{v.product.sku || '—'}</td>
                    <td className="td">{v.product.category}</td>
                    <td className="td nums">{v.product.sellingPrice || '—'}</td>
                    <td className="td">{v.errs.length ? <span className="flex items-center gap-1 text-xs text-rose-600"><XCircle className="h-3.5 w-3.5" /> {v.errs.join(', ')}</span> : <CheckCircle2 className="h-4 w-4 text-green-600" />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4">
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              {invalid.length > 0 && <Button variant="ghost" icon={<Download className="h-4 w-4" />} onClick={() => downloadCsv('import-errors.csv', [['Row', 'Errors', ...headers], ...invalid.map((v) => [v.line, v.errs.join('; '), ...data[v.line - 2]!])])}>Download error report</Button>}
            </div>
            <div className="flex items-center gap-3">
              {valid.length > remaining && <span className="text-xs text-amber-700">Only {remaining} fit in your plan</span>}
              <Button loading={importing} disabled={!valid.length} onClick={runImport}>Import {valid.length} products</Button>
            </div>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <div className="flex flex-col items-center py-10 text-center">
            <CheckCircle2 className="h-14 w-14 text-green-600" />
            <h2 className="mt-4 text-2xl font-bold">{result} products imported</h2>
            <p className="mt-1 text-slate-500">{invalid.length ? `${invalid.length} rows were skipped because of errors.` : 'All rows were imported successfully.'} Now add competitor URLs to start monitoring.</p>
            <div className="mt-6 flex gap-2">
              <Button variant="outline" onClick={() => { setStep(0); setData([]); }}>Import another file</Button>
              <Button onClick={() => nav('/app/products')}>Go to products</Button>
            </div>
          </div>
        </Card>
      )}
      <UpgradeModal open={!!limitMsg} onClose={() => setLimitMsg(null)} message={limitMsg ?? undefined} />
    </>
  );
}
