import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Loader2, PartyPopper, ShieldCheck, TriangleAlert } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Button, Field, Input, Select, Stepper } from '@/components/ui';
import { CycleToggle, PlanCard } from '@/components/PlanCard';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDocumentTitle } from '@/lib/hooks';
import { ApiError, competitorProductsApi, competitorsApi, productsApi } from '@/lib/api';
import { cn, domainOf, isValidUrl, money } from '@/lib/utils';
import * as db from '@/mock/seed';

const STEPS = ['Workspace', 'Choose plan', 'First product', 'Add competitor', 'Done'];
const KEY = 'pw_onboarding';

export default function Onboarding() {
  useDocumentTitle('Get started');
  const { user, update, logout } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch {
      return null;
    }
  })();
  const pre = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('pw_selected_plan') ?? 'null');
    } catch {
      return null;
    }
  })();
  const [step, setStep] = useState<number>(saved?.step ?? 0);
  const [ws, setWs] = useState(saved?.ws ?? { name: user?.organization ?? '', currency: 'USD', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  const [planSlug, setPlanSlug] = useState<string>(saved?.planSlug ?? pre?.plan ?? 'growth');
  const [cycle, setCycle] = useState<'MONTHLY' | 'YEARLY'>(saved?.cycle ?? (pre?.cycle === 'yearly' ? 'YEARLY' : 'MONTHLY'));
  const [product, setProduct] = useState(saved?.product ?? { name: '', sku: '', price: '', url: '' });
  const [productId, setProductId] = useState<string | null>(saved?.productId ?? null);
  const [comp, setComp] = useState({ url: '' });
  const [validation, setValidation] = useState<{ state: 'idle' | 'checking' | 'ok' | 'error'; message?: string; supported?: boolean; price?: number }>({ state: 'idle' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ step, ws, planSlug, cycle, product, productId }));
    } catch {
      /* ignore */
    }
  }, [step, ws, planSlug, cycle, product, productId]);

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const saveWorkspace = () => {
    if (ws.name.trim().length < 2) return setErrors({ name: 'Enter a workspace name.' });
    setErrors({});
    update({ organization: ws.name });
    next();
  };

  const saveProduct = async () => {
    const er: Record<string, string> = {};
    if (product.name.trim().length < 2) er.name = 'Enter a product name.';
    if (!(Number(product.price) > 0)) er.price = 'Enter a price greater than 0.';
    if (product.url && !isValidUrl(product.url)) er.url = 'Enter a valid URL.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      if (!productId) {
        const p = await productsApi.create({
          name: product.name, sku: product.sku, description: '', category: 'Uncategorized', sellingPrice: Number(product.price),
          currency: ws.currency, productUrl: product.url || undefined, status: 'ACTIVE',
        });
        setProductId(p.id);
      }
      next();
    } catch (e) {
      toast.error('Could not save product', e instanceof ApiError ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const validate = async () => {
    setValidation({ state: 'checking' });
    try {
      const r = await competitorProductsApi.validateUrl(comp.url, productId ?? undefined);
      setValidation({ state: 'ok', supported: r.supported, price: r.preview.price });
    } catch (e) {
      setValidation({ state: 'error', message: e instanceof ApiError ? e.message : 'Validation failed' });
    }
  };

  const saveCompetitor = async () => {
    if (validation.state !== 'ok' || !productId) return;
    setBusy(true);
    const domain = domainOf(comp.url);
    let c = db.competitors.find((x) => x.domain === domain);
    if (!c) c = await competitorsApi.create({ name: domain.split('.')[0]!.replace(/^\w/, (m) => m.toUpperCase()), websiteUrl: `https://${domain}` });
    await competitorProductsApi.add(productId, { competitorId: c.id, url: comp.url });
    setBusy(false);
    next();
  };

  const finish = () => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    update({ onboarded: true });
    nav('/app/dashboard', { replace: true });
    toast.success('Welcome aboard! 🎉', 'Your first price check is running.');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
        <Logo />
        <button className="text-sm text-slate-500 hover:text-slate-900" onClick={() => { logout(); nav('/login'); }}>Log out</button>
      </header>
      <div className="mx-auto max-w-4xl px-4 py-10">
        <Stepper steps={STEPS} current={step} />
        <div className="card mt-10 p-6 sm:p-8">
          {step === 0 && (
            <div className="mx-auto max-w-lg">
              <h1 className="text-2xl font-extrabold">Set up your workspace</h1>
              <p className="mt-1 text-slate-500">This is where your products, competitors and team live.</p>
              <div className="mt-6 space-y-4">
                <Field label="Workspace name" required error={errors.name}><Input value={ws.name} onChange={(e) => setWs({ ...ws, name: e.target.value })} invalid={!!errors.name} /></Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Default currency">
                    <Select value={ws.currency} onChange={(e) => setWs({ ...ws, currency: e.target.value })} options={['USD', 'EUR', 'GBP', 'PKR', 'AED', 'CAD', 'AUD'].map((c) => ({ value: c, label: c }))} />
                  </Field>
                  <Field label="Timezone">
                    <Select value={ws.timezone} onChange={(e) => setWs({ ...ws, timezone: e.target.value })}>
                      {[ws.timezone, 'UTC', 'Asia/Karachi', 'Europe/London', 'America/New_York', 'Asia/Dubai'].filter((v, i, a) => a.indexOf(v) === i).map((t) => <option key={t}>{t}</option>)}
                    </Select>
                  </Field>
                </div>
              </div>
              <div className="mt-8 flex justify-end"><Button onClick={saveWorkspace}>Continue</Button></div>
            </div>
          )}

          {step === 1 && (
            <div>
              <div className="flex flex-col items-center text-center">
                <h1 className="text-2xl font-extrabold">Choose your plan</h1>
                <p className="mt-1 text-slate-500">Your 14-day free trial starts now — no card needed. You can change plans any time.</p>
                <div className="mt-5"><CycleToggle cycle={cycle} onChange={setCycle} /></div>
              </div>
              <div className="mt-8 grid gap-4 md:grid-cols-3">
                {db.plans.filter((p) => p.priceMonthly !== null).map((p) => (
                  <div key={p.id} className={cn('rounded-2xl', planSlug === p.slug && 'ring-2 ring-primary-600 ring-offset-2')}>
                    <PlanCard plan={{ ...p, popular: false }} cycle={cycle} action={<Button block variant={planSlug === p.slug ? 'primary' : 'outline'} onClick={() => setPlanSlug(p.slug)}>{planSlug === p.slug ? 'Selected' : 'Select'}</Button>} />
                  </div>
                ))}
              </div>
              <div className="mt-8 flex justify-between"><Button variant="outline" onClick={back}>Back</Button><Button onClick={next}>Start 14-day trial</Button></div>
            </div>
          )}

          {step === 2 && (
            <div className="mx-auto max-w-lg">
              <h1 className="text-2xl font-extrabold">Add your first product</h1>
              <p className="mt-1 text-slate-500">You can import the rest of your catalog later.</p>
              <div className="mt-6 space-y-4">
                <Field label="Product name" required error={errors.name}><Input value={product.name} onChange={(e) => setProduct({ ...product, name: e.target.value })} invalid={!!errors.name} placeholder="e.g. Wireless Earbuds Pro" /></Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="SKU"><Input value={product.sku} onChange={(e) => setProduct({ ...product, sku: e.target.value })} /></Field>
                  <Field label="Your selling price" required error={errors.price}>
                    <Input type="number" min="0" step="0.01" prefix={ws.currency} value={product.price} onChange={(e) => setProduct({ ...product, price: e.target.value })} invalid={!!errors.price} />
                  </Field>
                </div>
                <Field label="Your product URL" hint="Optional — the page on your own store" error={errors.url}><Input value={product.url} onChange={(e) => setProduct({ ...product, url: e.target.value })} placeholder="https://" invalid={!!errors.url} /></Field>
              </div>
              <div className="mt-8 flex items-center justify-between">
                <Button variant="outline" onClick={back}>Back</Button>
                <div className="flex items-center gap-3">
                  <button className="text-sm text-slate-500 hover:text-slate-900" onClick={() => setStep(4)}>Skip for now</button>
                  <Button loading={busy} onClick={saveProduct}>Continue</Button>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="mx-auto max-w-lg">
              <h1 className="text-2xl font-extrabold">Add a competitor URL</h1>
              <p className="mt-1 text-slate-500">Paste the same product’s page on a competitor’s store.</p>
              <div className="mt-6 space-y-3">
                <Field label="Competitor product URL" required>
                  <div className="flex gap-2">
                    <Input value={comp.url} onChange={(e) => { setComp({ url: e.target.value }); setValidation({ state: 'idle' }); }} placeholder="https://www.competitor.com/product/…" />
                    <Button variant="outline" onClick={validate} loading={validation.state === 'checking'} disabled={!comp.url}>Validate</Button>
                  </div>
                </Field>
                {validation.state === 'checking' && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Fetching page and looking for a price…</p>}
                {validation.state === 'error' && <p className="flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"><TriangleAlert className="h-4 w-4" /> {validation.message}</p>}
                {validation.state === 'ok' && (
                  <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                    <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4" /> Found {money(validation.price ?? 0)} · In stock</p>
                    <p className="mt-1 text-xs">{validation.supported ? 'Supported site — high accuracy extraction.' : 'Not yet on our supported list — we will try generic extraction.'}</p>
                  </div>
                )}
              </div>
              <div className="mt-8 flex items-center justify-between">
                <Button variant="outline" onClick={back}>Back</Button>
                <div className="flex items-center gap-3">
                  <button className="text-sm text-slate-500 hover:text-slate-900" onClick={next}>Skip for now</button>
                  <Button loading={busy} disabled={validation.state !== 'ok'} onClick={saveCompetitor}>Start monitoring</Button>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="flex flex-col items-center py-6 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-green-50 text-green-600"><PartyPopper className="h-8 w-8" /></span>
              <h1 className="mt-5 text-3xl font-extrabold">You’re all set!</h1>
              <p className="mt-2 max-w-md text-slate-500">Your {db.plans.find((p) => p.slug === planSlug)?.name} trial is active and the first price check is queued. We’ll notify you as soon as prices arrive.</p>
              <ul className="mt-6 space-y-2 text-left text-sm text-slate-600">
                <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-green-600" /> Workspace “{ws.name}” created</li>
                <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-green-600" /> 14-day trial started</li>
                <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-green-600" /> {productId ? 'First product added' : 'Add products any time from the dashboard'}</li>
              </ul>
              <Button size="lg" className="mt-8" onClick={finish}>Go to dashboard</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
