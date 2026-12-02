import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Ban, FlaskConical, History, Pencil, Plus, RotateCcw, Undo2 } from 'lucide-react';
import { Badge, Button, Card, DataTable, Drawer, Field, FilterSelect, Input, PageHeader, RadioCards, StatusPill, Switch, Tabs, type Column } from '@/components/ui';
import { ApiError, adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, money, timeAgo } from '@/lib/utils';
import { usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { ErrorCode, FailedUrl, SiteRuleVersion, SupportedSite } from '@/types';

const errorHelp: Record<ErrorCode, string> = {
  TIMEOUT: 'Site did not respond in time',
  BLOCKED_403: 'Site blocked our request',
  NOT_FOUND_404: 'Product page no longer exists',
  PRICE_NOT_FOUND: 'Page loaded but no price found',
  PARSE_ERROR: 'Price found but could not be read',
  INVALID_PRICE: 'Price outside the sane range',
  ROBOTS_DISALLOWED: 'robots.txt disallows the page',
};

type Tab = 'failed' | 'sites';

export default function FailedUrls() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const tab: Tab = pathname.endsWith('supported-sites') ? 'sites' : 'failed';
  useDocumentTitle(tab === 'sites' ? 'Supported sites' : 'Failed URLs');
  return (
    <>
      <PageHeader title="Failed URLs & supported sites" subtitle="Fix extraction problems and maintain per-site rules." />
      <Tabs<Tab> className="mb-6" value={tab} onChange={(t) => nav(t === 'sites' ? '/admin/supported-sites' : '/admin/failed-urls')} tabs={[{ value: 'failed', label: 'Failed URLs' }, { value: 'sites', label: 'Supported sites' }]} />
      {tab === 'failed' ? <FailedTab /> : <SitesTab />}
    </>
  );
}

function FailedTab() {
  const toast = useToast();
  const { data, loading, error, refetch, reload } = useApi(() => adminApi.failedUrls());
  const [code, setCode] = useState('');
  const [params] = useSearchParams();
  const [domain, setDomain] = useState(() => params.get('domain') ?? '');
  const [selected, setSelected] = useState<string[]>([]);
  const all = data ?? [];
  const rows = all.filter((f) => (!code || f.errorCode === code) && (!domain || f.domain === domain));

  const act = async (ids: string[], a: 'retry' | 'unsupported') => {
    await adminApi.failedUrlAction(ids, a);
    toast.success(a === 'retry' ? `${ids.length} URL(s) queued for retry` : `${ids.length} URL(s) marked unsupported — customers are notified`);
    setSelected([]);
    reload();
  };

  const cols: Column<FailedUrl>[] = [
    { key: 'url', header: 'URL', cell: (f) => <div className="max-w-[320px]"><a href={f.url} target="_blank" rel="noreferrer noopener" className="block truncate text-sm text-primary-600 hover:underline">{f.url.replace(/^https?:\/\//, '')}</a><p className="text-xs text-slate-500">{f.organization}</p></div> },
    { key: 'domain', header: 'Domain', sortValue: (f) => f.domain, cell: (f) => f.domain },
    { key: 'err', header: 'Error', cell: (f) => <span title={errorHelp[f.errorCode]}><Badge tone={f.errorCode === 'TIMEOUT' ? 'amber' : 'red'}>{f.errorCode}</Badge></span> },
    { key: 'fails', header: 'Failures', sortValue: (f) => f.failures, cell: (f) => <span className="nums font-semibold text-rose-600">{f.failures}</span> },
    { key: 'last', header: 'Last attempt', sortValue: (f) => f.lastAttempt, cell: (f) => <span className="text-xs text-slate-500">{timeAgo(f.lastAttempt)}</span> },
    { key: 'status', header: 'Status', cell: (f) => <StatusPill status={f.status} /> },
    { key: 'a', header: '', cell: (f) => <Button size="xs" variant="outline" icon={<RotateCcw className="h-3.5 w-3.5" />} disabled={f.status === 'RETRYING'} onClick={() => act([f.id], 'retry')}>Retry</Button> },
  ];

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {(Object.keys(errorHelp) as ErrorCode[]).map((c) => (
          <button key={c} onClick={() => setCode(code === c ? '' : c)} className={cn('card p-3 text-left transition hover:shadow-md', code === c && 'ring-2 ring-primary-500')}>
            <p className="nums text-xl font-bold text-slate-900">{all.filter((f) => f.errorCode === c).length}</p>
            <p className="font-mono text-[10px] font-semibold text-slate-700">{c}</p>
            <p className="mt-0.5 text-[11px] leading-tight text-slate-500">{errorHelp[c]}</p>
          </button>
        ))}
      </div>
      <DataTable
        rows={data ? rows : null}
        loading={loading}
        error={error}
        onRetry={refetch}
        columns={cols}
        rowKey={(f) => f.id}
        searchable={(f) => f.url + f.organization}
        defaultSort={{ key: 'fails', dir: 'desc' }}
        selectable
        selected={selected}
        onSelectedChange={setSelected}
        bulkBar={(ids) => (
          <>
            <Button size="sm" variant="outline" icon={<RotateCcw className="h-4 w-4" />} onClick={() => act(ids, 'retry')}>Retry</Button>
            <Button size="sm" variant="danger" icon={<Ban className="h-4 w-4" />} onClick={() => act(ids, 'unsupported')}>Mark unsupported</Button>
          </>
        )}
        filters={
          <>
            <FilterSelect label="Error" value={code} onChange={setCode} options={[{ value: '', label: 'All errors' }, ...(Object.keys(errorHelp) as ErrorCode[]).map((c) => ({ value: c, label: c }))]} />
            <FilterSelect label="Domain" value={domain} onChange={setDomain} options={[{ value: '', label: 'All domains' }, ...[...new Set([...all.map((f) => f.domain), ...(domain ? [domain] : [])])].map((d) => ({ value: d, label: d }))]} />
          </>
        }
      />
    </>
  );
}

const blankSite: SupportedSite = { id: '', domain: '', name: '', strategy: 'AUTO', priceSelector: '', currencySelector: '', availabilitySelector: '', requiresJs: false, rpm: 20, successRate: 0, urls: 0, status: 'ACTIVE' };

function SitesTab() {
  const { isSuperAdmin } = usePermissions();
  const { data, loading, error, refetch, reload } = useApi(() => adminApi.sites());
  const [edit, setEdit] = useState<SupportedSite | null>(null);

  const cols: Column<SupportedSite>[] = [
    { key: 'name', header: 'Site', sortValue: (s) => s.name, cell: (s) => <div><p className="font-semibold text-slate-900">{s.name}</p><p className="text-xs text-slate-500">{s.domain}</p></div> },
    { key: 'strategy', header: 'Strategy', cell: (s) => <Badge tone={s.strategy === 'BROWSER' ? 'purple' : s.strategy === 'RULE' ? 'teal' : 'gray'}>{s.strategy}</Badge> },
    { key: 'js', header: 'JS', cell: (s) => (s.requiresJs ? 'Yes' : 'No') },
    { key: 'rpm', header: 'Rate limit', sortValue: (s) => s.rpm, cell: (s) => <span className="nums text-xs">{s.rpm}/min</span> },
    { key: 'urls', header: 'URLs', sortValue: (s) => s.urls, cell: (s) => <span className="nums">{s.urls.toLocaleString()}</span> },
    { key: 'success', header: 'Success', sortValue: (s) => s.successRate, cell: (s) => <span className={cn('nums font-semibold', s.successRate < 90 ? 'text-rose-600' : 'text-green-700')}>{s.successRate}%</span> },
    { key: 'status', header: 'Status', cell: (s) => <StatusPill status={s.status} /> },
    { key: 'a', header: '', cell: (s) => isSuperAdmin && <Button size="xs" variant="outline" icon={<Pencil className="h-3.5 w-3.5" />} onClick={(e) => { e.stopPropagation(); setEdit({ ...s }); }}>Edit rule</Button> },
  ];

  return (
    <>
      <DataTable
        rows={data}
        loading={loading}
        error={error}
        onRetry={refetch}
        columns={cols}
        rowKey={(s) => s.id}
        searchable={(s) => s.name + s.domain}
        toolbarRight={isSuperAdmin && <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setEdit({ ...blankSite })}>Add site</Button>}
      />
      <Card className="mt-6">
        <p className="text-sm text-slate-600"><b>How extraction works:</b> AUTO tries JSON-LD, then meta tags, then common selectors. RULE uses the CSS selectors you set here. BROWSER renders the page with a headless browser first (slower, use only for JavaScript-heavy sites).</p>
      </Card>
      <SiteDrawer site={edit} onClose={() => setEdit(null)} onSaved={reload} />
    </>
  );
}

function SiteDrawer({ site, onClose, onSaved }: { site: SupportedSite | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [s, setS] = useState<SupportedSite>(blankSite);
  const [testUrl, setTestUrl] = useState('');
  const [test, setTest] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [versions, setVersions] = useState<SiteRuleVersion[]>([]);
  useEffect(() => {
    if (!site) return;
    setS(site); setTest(null); setErrors({}); setTestUrl(site.domain ? `https://${site.domain}/` : '');
    setVersions([]);
    if (site.id) adminApi.siteVersions(site.id).then(setVersions);
  }, [site]);

  const runTest = async () => {
    setTesting(true);
    setTest(null);
    try {
      const r = await adminApi.testRule(testUrl);
      setTest({ ok: true, text: `Price ${money(r.price, r.currency)} · ${r.availability} · method ${r.method} · ${r.ms} ms` });
    } catch (e) {
      setTest({ ok: false, text: e instanceof ApiError ? e.message : 'Test failed' });
    } finally {
      setTesting(false);
    }
  };

  const save = async () => {
    const er: Record<string, string> = {};
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(s.domain)) er.domain = 'Enter a domain like shop.com';
    if (!s.name.trim()) er.name = 'Enter a name.';
    if (s.strategy === 'RULE' && !s.priceSelector.trim()) er.priceSelector = 'A price selector is required for RULE strategy.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    await adminApi.saveSite(s);
    setBusy(false);
    toast.success('Site rule saved');
    onSaved();
    onClose();
  };

  return (
    <Drawer open={!!site} onClose={onClose} width="max-w-xl" title={s.id ? `Edit ${site?.name}` : 'Add supported site'} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save rule</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Domain" required error={errors.domain}><Input value={s.domain} onChange={(e) => setS({ ...s, domain: e.target.value.trim() })} placeholder="shop.com" invalid={!!errors.domain} /></Field>
          <Field label="Display name" required error={errors.name}><Input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} invalid={!!errors.name} /></Field>
        </div>
        <Field label="Strategy">
          <RadioCards cols={3} value={s.strategy} onChange={(v) => setS({ ...s, strategy: v })} options={[{ value: 'AUTO', label: 'Auto', description: 'Structured data' }, { value: 'RULE', label: 'Rule', description: 'CSS selectors' }, { value: 'BROWSER', label: 'Browser', description: 'Render JS' }]} />
        </Field>
        <Field label="Price selector" required={s.strategy === 'RULE'} error={errors.priceSelector}><Input className="font-mono" value={s.priceSelector} onChange={(e) => setS({ ...s, priceSelector: e.target.value })} placeholder=".product-price .amount" invalid={!!errors.priceSelector} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Currency selector"><Input className="font-mono" value={s.currencySelector} onChange={(e) => setS({ ...s, currencySelector: e.target.value })} placeholder="meta[itemprop=priceCurrency]" /></Field>
          <Field label="Availability selector"><Input className="font-mono" value={s.availabilitySelector} onChange={(e) => setS({ ...s, availabilitySelector: e.target.value })} placeholder=".stock-status" /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Requests per minute" hint="Per-domain politeness limit"><Input type="number" min={1} max={120} value={s.rpm} onChange={(e) => setS({ ...s, rpm: Number(e.target.value) })} /></Field>
          <div className="space-y-3 pt-6">
            <Switch checked={s.requiresJs} onChange={(v) => setS({ ...s, requiresJs: v })} label="Requires JavaScript" />
            <Switch checked={s.status === 'ACTIVE'} onChange={(v) => setS({ ...s, status: v ? 'ACTIVE' : 'DISABLED' })} label="Active" />
          </div>
        </div>
        {s.id && (
          <div className="rounded-lg border border-slate-200">
            <p className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900"><History className="h-4 w-4" /> Version history</p>
            {versions.length === 0 ? (
              <p className="px-4 py-3 text-sm text-slate-500">No earlier versions. A version is kept every time the rule changes.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {versions.map((v) => (
                  <li key={v.version} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">v{v.version} <Badge className="ml-1">{v.rule.strategy}</Badge></p>
                      <p className="truncate font-mono text-xs text-slate-500" title={v.rule.priceSelector}>{v.rule.priceSelector || '(automatic)'}</p>
                      <p className="text-xs text-slate-500">{v.savedBy} · {timeAgo(v.savedAt)}</p>
                    </div>
                    <Button size="xs" variant="outline" icon={<Undo2 className="h-3.5 w-3.5" />} onClick={() => { setS({ ...s, ...v.rule }); setTest(null); toast.info(`Loaded v${v.version}`, 'Test it, then “Save rule” to roll back.'); }}>Restore</Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <p className="label">Test the rule</p>
          <div className="flex gap-2">
            <Input value={testUrl} onChange={(e) => setTestUrl(e.target.value)} placeholder="https://shop.com/product/123" />
            <Button variant="outline" loading={testing} icon={<FlaskConical className="h-4 w-4" />} onClick={runTest}>Test</Button>
          </div>
          {test && <p className={cn('mt-2 rounded-md px-3 py-2 text-sm', test.ok ? 'bg-green-50 text-green-800' : 'bg-rose-50 text-rose-700')}>{test.text}</p>}
        </div>
      </div>
    </Drawer>
  );
}
