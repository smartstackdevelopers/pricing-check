import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BellRing, Check, ChevronDown, Clock, FileSpreadsheet, GitCompareArrows, History, PackageX, PlayCircle, Quote, Sparkles, Star, TrendingDown, TrendingUp, Trophy, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { PlanCard, CycleToggle } from '@/components/PlanCard';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { publicApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { LiveHeroChart } from './LiveHeroChart';
import { BrowserFrame, CtaBand, Photo, SectionTitle, photos, tone } from './shared';
import { faqs, features, steps, testimonials } from './content';

const ticker: [string, string, string, number][] = [
  ['Wireless Earbuds Pro X', 'TechMart', '$104.15', -5.3], ['Bluetooth Speaker Mini', 'TechMart', '$51.04', 10.5],
  ['Smart Watch Series 5', 'UrbanStore', '$271.12', -10.4], ['27" 4K Monitor', 'TechMart', '$353.35', 8.1],
  ['4K Action Camera', 'UrbanStore', '$153.41', -11.5], ['Yoga Mat Premium', 'GadgetHub', '$43.41', -3.2],
  ['USB-C Hub 8-in-1', 'ShopZone', '$34.81', -4.6], ['Air Purifier HEPA 300', 'ElectroWorld', '$161.63', 2.4],
  ['Running Shoes Air Flow', 'TechMart', '$106.38', -6.1], ['Tablet 11" 128GB', 'UrbanStore', '$406.56', 1.9],
];

const showcase = [
  { icon: <GitCompareArrows className="h-5 w-5" />, color: 'from-primary-600 to-violet-600', eyebrow: 'Price comparison', title: 'Know exactly where you stand on every product', text: 'One matrix with your price against every competitor. Cheaper and more expensive prices are highlighted, so the products losing you sales jump out immediately.', bullets: ['Cheapest, middle or most expensive — per product', 'Average gap vs the lowest competitor', 'Filter by category, competitor or position'], img: '/screens/comparison.webp', url: 'app.smartstackdevelopers.com/comparison' },
  { icon: <BellRing className="h-5 w-5" />, color: 'from-rose-500 to-orange-500', eyebrow: 'Instant alerts', title: 'Hear about price changes before your customers do', text: 'Get notified in the dashboard and by email the moment a competitor raises or drops a price, runs out of stock or undercuts your target.', bullets: ['Increase, decrease and out-of-stock alerts', 'Per-product thresholds and mute', 'Daily or instant email digests'], img: '/screens/alerts.webp', url: 'app.smartstackdevelopers.com/alerts' },
  { icon: <History className="h-5 w-5" />, color: 'from-teal-500 to-sky-500', eyebrow: 'Price history', title: 'Spot competitor pricing patterns over time', text: 'Every check is stored. See how prices moved over weeks and months, when competitors run promotions and how low they are willing to go.', bullets: ['7, 30, 90 and 180-day views', 'Min, max and average per competitor', 'Export history to CSV or Excel'], img: '/screens/history.webp', url: 'app.smartstackdevelopers.com/price-history' },
];

const audiences = [
  { photo: photos.storeOwner, title: 'Independent store owners', text: 'Stay competitive without spending evenings checking other stores.' },
  { photo: photos.fashionStore, title: 'Fashion & lifestyle brands', text: 'Track seasonal discounts and promotions across your category.' },
  { photo: photos.warehouse, title: 'Wholesale & distributors', text: 'Monitor large catalogs and protect your margins at scale.' },
  { photo: photos.analyticsLaptop, title: 'Pricing & e-commerce teams', text: 'One shared view of the market, with reports every Monday.' },
];

/** Counts up from 0 once the element scrolls into view. */
function CountUp({ to, suffix = '', decimals = 0 }: { to: number; suffix?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return setV(to);
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - start) / 1400);
        setV(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={ref} className="nums">{v.toFixed(decimals)}{suffix}</span>;
}

export default function Home() {
  useDocumentTitle('Competitor Price Monitoring & Intelligence');
  const plans = useApi(() => publicApi.plans());
  const [cycle, setCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,.04)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]" />
        <div className="absolute -right-32 -top-40 h-[34rem] w-[34rem] rounded-full bg-primary-600/40 blur-3xl motion-safe:animate-blob" />
        <div className="absolute -bottom-48 -left-24 h-[28rem] w-[28rem] rounded-full bg-fuchsia-600/30 blur-3xl motion-safe:animate-blob [animation-delay:-5s]" />
        <div className="absolute left-1/3 top-1/4 h-72 w-72 rounded-full bg-cyan-500/20 blur-3xl motion-safe:animate-blob [animation-delay:-9s]" />

        <div className="container-page relative grid items-center gap-14 py-20 lg:grid-cols-[1.05fr_1fr] lg:py-28">
          <div className="motion-safe:animate-rise-in">
            <span className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-orange-500 via-pink-500 to-violet-500 bg-[length:200%_200%] px-4 py-1.5 text-xs font-bold uppercase tracking-wider shadow-lg shadow-pink-500/20 motion-safe:animate-gradient-x">
              <Sparkles className="h-3.5 w-3.5" /> Price intelligence for e-commerce
            </span>
            <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.4rem] xl:text-6xl">
              Track every competitor price.{' '}
              <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-pink-500 bg-[length:200%_200%] bg-clip-text text-transparent motion-safe:animate-gradient-x">React before they do.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
              Monitor competitor prices automatically, compare your position in the market and get instant alerts when prices change — all in one dashboard.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button size="lg" variant="accent" to="/register" className="shadow-lg shadow-orange-500/30 transition hover:-translate-y-0.5" iconRight={<ArrowRight className="h-4 w-4" />}>Start free trial</Button>
              <Button size="lg" variant="primary" to="/how-it-works" className="shadow-lg shadow-primary-600/30 transition hover:-translate-y-0.5" icon={<PlayCircle className="h-5 w-5" />}>See how it works</Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
              {['14-day free trial', 'No credit card', 'Cancel anytime'].map((t) => (
                <span key={t} className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400/15"><Check className="h-3.5 w-3.5 text-emerald-400" /></span>{t}</span>
              ))}
            </div>
            <div className="mt-10 flex items-center gap-4">
              <div className="flex -space-x-2">
                {['SM', 'JW', 'AR', 'HN'].map((n, i) => (
                  <span key={n} className={cn('flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white ring-2 ring-navy', tone(i))}>{n}</span>
                ))}
              </div>
              <div className="text-sm">
                <div className="flex text-amber-400">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}</div>
                <p className="text-slate-400">Loved by growing online retailers</p>
              </div>
            </div>
          </div>

          <div className="relative motion-safe:animate-rise-in [animation-delay:.15s]">
            <div className="absolute -inset-1 rounded-[1.75rem] bg-gradient-to-br from-primary-500/60 via-fuchsia-500/40 to-amber-400/50 opacity-70 blur-lg" />
            <div className="relative rounded-3xl border border-white/10 bg-navy-800/80 p-6 shadow-2xl backdrop-blur-xl">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">Market overview</p>
                  <p className="font-bold text-white">Wireless Earbuds Pro X</p>
                </div>
                <span className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-slate-300 ring-1 ring-white/10">Last 12 checks</span>
              </div>
              <LiveHeroChart />
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                {[[248, '', 'Products tracked'], [37, '', 'Competitors'], [12, ' min', 'Last check']].map(([v, s, l]) => (
                  <div key={l as string} className="rounded-xl bg-white/5 py-3 ring-1 ring-white/5">
                    <p className="text-xl font-bold text-white"><CountUp to={v as number} suffix={s as string} /></p>
                    <p className="text-[11px] text-slate-400">{l}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="absolute -left-16 bottom-[7.5rem] hidden w-60 rounded-2xl border border-white/10 bg-white p-3.5 text-slate-900 shadow-2xl motion-safe:animate-float sm:block">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white"><TrendingDown className="h-5 w-5" /></span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600">Price drop detected</p>
                  <p className="nums text-sm font-bold">TechMart −5.3%</p>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-8 -right-6 hidden w-64 rounded-2xl border border-white/10 bg-white p-3.5 text-slate-900 shadow-2xl motion-safe:animate-float-slow sm:block">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white"><Trophy className="h-5 w-5" /></span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-600">Market position</p>
                  <p className="text-sm font-bold">You’re the cheapest!</p>
                </div>
              </div>
            </div>
            <div className="absolute -top-4 right-8 hidden items-center gap-2 rounded-full bg-rose-500 px-3 py-1.5 text-xs font-bold text-white shadow-xl shadow-rose-500/30 motion-safe:animate-float lg:flex [animation-delay:-3s]">
              <PackageX className="h-3.5 w-3.5" /> Competitor out of stock
            </div>
          </div>
        </div>

        {/* LIVE TICKER */}
        <div className="relative border-t border-white/10 bg-white/[0.03] py-3.5">
          <div className="flex w-max motion-safe:animate-marquee hover:[animation-play-state:paused]">
            {[...ticker, ...ticker].map(([p, c, price, ch], i) => (
              <span key={i} className="mx-6 flex items-center gap-2 whitespace-nowrap text-sm">
                <span className="font-semibold text-white">{p}</span>
                <span className="text-slate-500">{c}</span>
                <span className="nums font-semibold text-slate-200">{price}</span>
                <span className={cn('nums flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold', ch < 0 ? 'bg-emerald-400/15 text-emerald-300' : 'bg-rose-400/15 text-rose-300')}>
                  {ch < 0 ? <TrendingDown className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}{ch > 0 ? '+' : ''}{ch}%
                </span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* PLATFORMS */}
      <section className="border-b border-slate-100 py-10">
        <div className="container-page">
          <p className="text-center text-xs font-semibold uppercase tracking-wider text-slate-400">Track competitors selling on</p>
          <div className="mt-6 grid grid-cols-2 gap-6 text-center text-xl font-extrabold text-slate-300 sm:grid-cols-3 lg:grid-cols-6">
            {['Shopify', 'WooCommerce', 'Magento', 'BigCommerce', 'Daraz', 'Amazon'].map((n) => <span key={n} className="transition hover:text-slate-500">{n}</span>)}
          </div>
        </div>
      </section>

      {/* PROBLEM vs SOLUTION */}
      <section className="container-page py-24">
        <SectionTitle eyebrow="Why it matters" title="Manual price checks don’t scale" subtitle="As your catalog grows, spreadsheets and browser tabs stop working. Automate it." />
        <div className="mt-14 grid gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-rose-200 shadow-sm">
            <div className="flex items-center gap-2 bg-gradient-to-r from-rose-600 to-pink-600 px-6 py-3.5 font-semibold text-white"><X className="h-5 w-5" /> Manual methods today</div>
            <ul className="space-y-3.5 bg-rose-50/60 p-6 text-slate-700">
              {['Visiting competitor websites one by one', 'Checking product prices manually', 'Keeping prices in spreadsheets', 'Comparing prices without historical records', 'Monitoring stock availability by hand', 'Spending hours finding market price changes'].map((t) => (
                <li key={t} className="flex items-start gap-3"><X className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" /> {t}</li>
              ))}
            </ul>
          </div>
          <div className="overflow-hidden rounded-2xl border border-emerald-200 shadow-lg shadow-emerald-500/10">
            <div className="flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-3.5 font-semibold text-white"><Check className="h-5 w-5" /> With Smart Stack Developers</div>
            <ul className="space-y-3.5 bg-emerald-50/60 p-6 text-slate-700">
              {['Automatic price collection from competitor URLs', 'Scheduled background monitoring', 'One centralized dashboard', 'Full price history and trend charts', 'Availability and out-of-stock tracking', 'Instant alerts in dashboard and by email'].map((t) => (
                <li key={t} className="flex items-start gap-3"><Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> {t}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="relative overflow-hidden bg-slate-50 py-24">
        <div className="absolute -right-40 top-0 h-96 w-96 rounded-full bg-primary-200/40 blur-3xl" />
        <div className="absolute -left-40 bottom-0 h-96 w-96 rounded-full bg-amber-200/40 blur-3xl" />
        <div className="container-page relative">
          <SectionTitle eyebrow="Features" title="Everything you need to win on price" subtitle="From catalog to alerts — one platform for competitor price intelligence." />
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.slice(0, 6).map((f, i) => (
              <div key={f.title} className="group relative rounded-2xl bg-white p-7 shadow-card ring-1 ring-slate-200 transition duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:ring-primary-200">
                <span className={cn('inline-flex h-12 w-12 items-center justify-center rounded-xl text-white shadow-lg transition duration-300 group-hover:scale-110 group-hover:rotate-3 [&>svg]:h-6 [&>svg]:w-6', tone(i))}>{f.icon}</span>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{f.title}</h3>
                <p className="mt-2 leading-relaxed text-slate-500">{f.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 text-center">
            <Button variant="outline" to="/features" iconRight={<ArrowRight className="h-4 w-4" />}>Explore all features</Button>
          </div>
        </div>
      </section>

      {/* SHOWCASE (real screens) */}
      <section className="py-24">
        <div className="container-page">
          <SectionTitle eyebrow="See it in action" title="Real screens from the real product" subtitle="This is exactly what you get after signing up — no mock-ups." />
          <div className="mt-20 space-y-28">
            {showcase.map((s, i) => (
              <div key={s.title} className="grid items-center gap-12 lg:grid-cols-[1fr_1.35fr]">
                <div className={cn(i % 2 === 1 && 'lg:order-2')}>
                  <span className={cn('flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg', s.color)}>{s.icon}</span>
                  <p className="mt-5 text-sm font-bold uppercase tracking-wider text-primary-600">{s.eyebrow}</p>
                  <h3 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">{s.title}</h3>
                  <p className="mt-4 text-lg leading-relaxed text-slate-600">{s.text}</p>
                  <ul className="mt-6 space-y-3">
                    {s.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-3 text-slate-700"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100"><Check className="h-3.5 w-3.5 text-emerald-600" /></span>{b}</li>
                    ))}
                  </ul>
                </div>
                <div className={cn('relative isolate', i % 2 === 1 && 'lg:order-1')}>
                  <div className={cn('absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-br opacity-20 blur-2xl', s.color)} />
                  <BrowserFrame src={s.img} alt={`${s.eyebrow} screen`} url={s.url} className="transition duration-500 hover:-translate-y-1" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="bg-slate-50 py-24">
        <div className="container-page">
          <SectionTitle eyebrow="How it works" title="Up and running in 4 simple steps" />
          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <div key={s.title} className="relative rounded-2xl bg-white p-6 shadow-card ring-1 ring-slate-200">
                <span className={cn('flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold text-white shadow-lg', tone(i))}>{i + 1}</span>
                {i < 3 && <ArrowRight className="absolute -right-5 top-9 z-10 hidden h-5 w-5 text-slate-300 lg:block" />}
                <h3 className="mt-5 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-slate-500">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DASHBOARD PREVIEW */}
      <section className="relative overflow-hidden bg-navy py-24 text-white">
        <div className="absolute -left-40 top-10 h-96 w-96 rounded-full bg-primary-600/30 blur-3xl motion-safe:animate-blob" />
        <div className="absolute -right-20 bottom-0 h-96 w-96 rounded-full bg-fuchsia-600/20 blur-3xl motion-safe:animate-blob [animation-delay:-6s]" />
        <div className="container-page relative grid items-center gap-14 lg:grid-cols-[1fr_1.5fr]">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-amber-400">Your pricing command center</p>
            <h2 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">See the whole market at a glance</h2>
            <ul className="mt-8 space-y-5 text-slate-300">
              <li className="flex gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15"><BellRing className="h-5 w-5 text-rose-400" /></span> Alerts for increases, decreases, stock and failed checks</li>
              <li className="flex gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15"><Clock className="h-5 w-5 text-teal-400" /></span> Last successful check and monitoring status per URL</li>
              <li className="flex gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15"><FileSpreadsheet className="h-5 w-5 text-amber-400" /></span> Export anything to CSV or Excel in one click</li>
            </ul>
            <Button className="mt-10 shadow-lg shadow-orange-500/30" variant="accent" size="lg" to="/register" iconRight={<ArrowRight className="h-4 w-4" />}>Try the dashboard</Button>
          </div>
          <div className="relative">
            <div className="absolute -inset-2 rounded-2xl bg-gradient-to-br from-primary-500/50 via-fuchsia-500/30 to-amber-400/40 blur-xl" />
            <BrowserFrame src="/screens/dashboard.webp" alt="Smart Stack Developers dashboard" className="relative" />
          </div>
        </div>
      </section>

      {/* WHO IT'S FOR */}
      <section className="py-24">
        <div className="container-page">
          <SectionTitle eyebrow="Who it’s for" title="Made for businesses that sell online" subtitle="From a single Shopify store to a wholesale catalog with thousands of SKUs." />
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {audiences.map((a) => (
              <figure key={a.title} className="group relative aspect-[3/4] overflow-hidden rounded-2xl shadow-lg">
                <Photo id={a.photo} alt={a.title} w={600} h={800} className="transition duration-700 group-hover:scale-110" />
                <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/40 to-transparent" />
                <figcaption className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <p className="text-lg font-bold">{a.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-200">{a.text}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section className="bg-slate-50 py-24">
        <div className="container-page">
          <SectionTitle eyebrow="Pricing" title="Simple plans that grow with your catalog" subtitle="Every plan includes a 14-day free trial." />
          <div className="mt-8 flex justify-center"><CycleToggle cycle={cycle} onChange={setCycle} /></div>
          <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            {(plans.data ?? []).map((p) => (
              <PlanCard key={p.id} plan={p} cycle={cycle} action={
                p.priceMonthly === null
                  ? <Button variant="outline" block to="/contact?topic=Enterprise">Contact sales</Button>
                  : <Button variant={p.popular ? 'primary' : 'outline'} block to={`/register?plan=${p.slug}&cycle=${cycle.toLowerCase()}`}>Start free trial</Button>
              } />
            ))}
            {plans.loading && Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-[460px] animate-pulse rounded-2xl bg-slate-100" />)}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-24">
        <div className="container-page">
          <SectionTitle eyebrow="Customers" title="Loved by pricing teams" />
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {testimonials.map((t, i) => (
              <figure key={t.name} className="relative flex flex-col rounded-2xl bg-white p-7 shadow-card ring-1 ring-slate-200 transition hover:-translate-y-1 hover:shadow-xl">
                <Quote className="h-9 w-9 text-primary-200" />
                <div className="mt-2 flex text-amber-400">{Array.from({ length: 5 }).map((_, k) => <Star key={k} className="h-4 w-4 fill-current" />)}</div>
                <blockquote className="mt-3 flex-1 leading-relaxed text-slate-700">“{t.text}”</blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  <span className={cn('flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold text-white', tone(i))}>{t.name.split(' ').map((p) => p[0]).join('')}</span>
                  <div>
                    <p className="font-semibold text-slate-900">{t.name}</p>
                    <p className="text-sm text-slate-500">{t.role}</p>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="container-page pb-12">
        <SectionTitle eyebrow="FAQ" title="Frequently asked questions" />
        <div className="mx-auto mt-10 max-w-3xl divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-card">
          {faqs.slice(0, 4).map((f, i) => (
            <div key={f.q}>
              <button className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-semibold text-slate-900" onClick={() => setOpenFaq(openFaq === i ? null : i)} aria-expanded={openFaq === i}>
                {f.q}
                <ChevronDown className={cn('h-5 w-5 shrink-0 text-slate-400 transition', openFaq === i && 'rotate-180')} />
              </button>
              {openFaq === i && <p className="animate-fade-in px-6 pb-5 text-slate-600">{f.a}</p>}
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">More questions? <Button variant="ghost" size="sm" to="/faq">Read the full FAQ</Button></p>
      </section>

      <CtaBand />
    </>
  );
}
