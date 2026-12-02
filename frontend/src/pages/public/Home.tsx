import { useState } from 'react';
import { ArrowRight, BellRing, Check, ChevronDown, Clock, FileSpreadsheet, PlayCircle, Quote, Star, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { PlanCard, CycleToggle } from '@/components/PlanCard';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { publicApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { HeroChart } from './HeroChart';
import { CtaBand, SectionTitle, tone } from './shared';
import { faqs, features, steps, testimonials } from './content';

export default function Home() {
  useDocumentTitle('Competitor Price Monitoring & Intelligence');
  const plans = useApi(() => publicApi.plans());
  const [cycle, setCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="absolute -right-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-primary-600/30 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-violet-700/30 blur-3xl" />
        <div className="container-page relative grid items-center gap-12 py-20 lg:grid-cols-2 lg:py-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-orange-600 px-4 py-1.5 text-xs font-bold uppercase tracking-wider">Price intelligence for e-commerce</span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Track every competitor price. <span className="text-amber-400">React before they do.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-slate-300">
              Monitor competitor prices automatically, compare your position in the market and get instant alerts when prices change — all in one dashboard.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" variant="accent" to="/register" iconRight={<ArrowRight className="h-4 w-4" />}>Start free trial</Button>
              <Button size="lg" variant="primary" to="/how-it-works" icon={<PlayCircle className="h-5 w-5" />}>See how it works</Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
              <span className="flex items-center gap-2"><Check className="h-4 w-4 text-green-400" /> 14-day free trial</span>
              <span className="flex items-center gap-2"><Check className="h-4 w-4 text-green-400" /> No credit card</span>
              <span className="flex items-center gap-2"><Check className="h-4 w-4 text-green-400" /> Cancel anytime</span>
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur">
            <HeroChart />
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              {[['248', 'Products tracked'], ['37', 'Competitors'], ['12 min', 'Last check']].map(([v, l]) => (
                <div key={l} className="rounded-xl bg-white/5 py-3">
                  <p className="nums text-xl font-bold text-white">{v}</p>
                  <p className="text-[11px] text-slate-400">{l}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* LOGOS */}
      <section className="border-b border-slate-100 py-10">
        <div className="container-page">
          <p className="text-center text-xs font-semibold uppercase tracking-wider text-slate-400">Trusted by growing online retailers</p>
          <div className="mt-6 grid grid-cols-2 gap-6 text-center text-lg font-extrabold text-slate-300 sm:grid-cols-3 lg:grid-cols-6">
            {['Urban Threads', 'Gadget Galaxy', 'HomeNest', 'FitGear', 'Pixel Shop', 'Sole Society'].map((n) => <span key={n}>{n}</span>)}
          </div>
        </div>
      </section>

      {/* PROBLEM vs SOLUTION */}
      <section className="container-page py-20">
        <SectionTitle eyebrow="Why it matters" title="Manual price checks don’t scale" subtitle="As your catalog grows, spreadsheets and browser tabs stop working. Automate it." />
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-rose-200">
            <div className="bg-rose-600 px-6 py-3 font-semibold text-white">Manual methods today</div>
            <ul className="space-y-3 bg-rose-50/60 p-6 text-slate-700">
              {['Visiting competitor websites one by one', 'Checking product prices manually', 'Keeping prices in spreadsheets', 'Comparing prices without historical records', 'Monitoring stock availability by hand', 'Spending hours finding market price changes'].map((t) => (
                <li key={t} className="flex items-start gap-3"><X className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" /> {t}</li>
              ))}
            </ul>
          </div>
          <div className="overflow-hidden rounded-2xl border border-green-200">
            <div className="bg-green-600 px-6 py-3 font-semibold text-white">With the platform</div>
            <ul className="space-y-3 bg-green-50/60 p-6 text-slate-700">
              {['Automatic price collection from competitor URLs', 'Scheduled background monitoring', 'One centralized dashboard', 'Full price history and trend charts', 'Availability and out-of-stock tracking', 'Instant alerts in dashboard and by email'].map((t) => (
                <li key={t} className="flex items-start gap-3"><Check className="mt-0.5 h-5 w-5 shrink-0 text-green-600" /> {t}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="bg-slate-50 py-20">
        <div className="container-page">
          <SectionTitle eyebrow="Features" title="Everything you need to win on price" subtitle="From catalog to alerts — one platform for competitor price intelligence." />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.slice(0, 6).map((f, i) => (
              <div key={f.title} className="card p-6 transition hover:-translate-y-0.5 hover:shadow-lg">
                <span className={cn('inline-flex h-11 w-11 items-center justify-center rounded-xl text-white [&>svg]:h-5 [&>svg]:w-5', tone(i))}>{f.icon}</span>
                <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
                <p className="mt-2 text-slate-500">{f.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Button variant="outline" to="/features" iconRight={<ArrowRight className="h-4 w-4" />}>Explore all features</Button>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="container-page py-20">
        <SectionTitle eyebrow="How it works" title="Up and running in 4 simple steps" />
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <div key={s.title} className="relative">
              <span className={cn('flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold text-white', tone(i))}>{i + 1}</span>
              {i < 3 && <span className="absolute left-14 right-0 top-6 hidden h-0.5 bg-slate-200 lg:block" />}
              <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-slate-500">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* DASHBOARD PREVIEW */}
      <section className="bg-navy py-20 text-white">
        <div className="container-page grid items-center gap-12 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-amber-400">Your pricing command center</p>
            <h2 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">See the whole market at a glance</h2>
            <ul className="mt-6 space-y-4 text-slate-300">
              <li className="flex gap-3"><BellRing className="h-6 w-6 shrink-0 text-rose-400" /> Alerts for increases, decreases, stock and failed checks</li>
              <li className="flex gap-3"><Clock className="h-6 w-6 shrink-0 text-teal-400" /> Last successful check and monitoring status per URL</li>
              <li className="flex gap-3"><FileSpreadsheet className="h-6 w-6 shrink-0 text-amber-400" /> Export anything to CSV or Excel in one click</li>
            </ul>
            <Button className="mt-8" variant="accent" size="lg" to="/register">Try the dashboard</Button>
          </div>
          <DashboardMock />
        </div>
      </section>

      {/* PRICING */}
      <section className="container-page py-20">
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
      </section>

      {/* TESTIMONIALS */}
      <section className="bg-slate-50 py-20">
        <div className="container-page">
          <SectionTitle eyebrow="Customers" title="Loved by pricing teams" />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {testimonials.map((t) => (
              <figure key={t.name} className="card p-6">
                <Quote className="h-8 w-8 text-primary-200" />
                <div className="mt-2 flex text-amber-400">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}</div>
                <blockquote className="mt-3 text-slate-700">“{t.text}”</blockquote>
                <figcaption className="mt-5">
                  <p className="font-semibold text-slate-900">{t.name}</p>
                  <p className="text-sm text-slate-500">{t.role}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ PREVIEW */}
      <section className="container-page py-20">
        <SectionTitle eyebrow="FAQ" title="Frequently asked questions" />
        <div className="mx-auto mt-10 max-w-3xl divide-y divide-slate-200 rounded-2xl border border-slate-200">
          {faqs.slice(0, 4).map((f, i) => (
            <div key={f.q}>
              <button className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-semibold text-slate-900" onClick={() => setOpenFaq(openFaq === i ? null : i)} aria-expanded={openFaq === i}>
                {f.q}
                <ChevronDown className={cn('h-5 w-5 shrink-0 text-slate-400 transition', openFaq === i && 'rotate-180')} />
              </button>
              {openFaq === i && <p className="px-6 pb-5 text-slate-600">{f.a}</p>}
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">More questions? <Button variant="ghost" size="sm" to="/faq">Read the full FAQ</Button></p>
      </section>

      <CtaBand />
    </>
  );
}

function DashboardMock() {
  const rows = [
    ['Wireless Earbuds Pro X', 'TechMart', '$98.00', '$95.00', -3.1],
    ['Smart Watch Series 5', 'GadgetHub', '$289.00', '$305.00', 5.5],
    ['Robot Vacuum S7', 'ShopZone', '$459.00', '$439.00', -4.4],
    ['4K Action Camera', 'PrimeDeals', '$179.00', '$184.00', 2.8],
  ] as const;
  return (
    <div className="rounded-2xl bg-white p-4 text-slate-700 shadow-2xl">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Tracked', '248', 'bg-primary-600'], ['Increases', '19', 'bg-rose-600'], ['Decreases', '26', 'bg-green-600'], ['Out of stock', '8', 'bg-amber-500']].map(([l, v, c]) => (
          <div key={l} className="relative overflow-hidden rounded-xl border border-slate-200 p-3">
            <span className={cn('absolute inset-x-0 top-0 h-1', c)} />
            <p className="text-[11px] text-slate-500">{l}</p>
            <p className="nums text-xl font-bold text-slate-900">{v}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
        <div className="bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">Recent price changes</div>
        {rows.map(([p, c, o, n, ch]) => (
          <div key={p} className="grid grid-cols-[1.6fr_1fr_.8fr_.8fr_.7fr] items-center gap-2 border-t border-slate-100 px-3 py-2 text-xs">
            <span className="truncate font-medium text-slate-900">{p}</span>
            <span className="truncate text-slate-500">{c}</span>
            <span className="nums text-slate-400 line-through">{o}</span>
            <span className="nums font-semibold text-slate-900">{n}</span>
            <span className={cn('nums rounded-full px-2 py-0.5 text-center font-bold', ch > 0 ? 'bg-rose-50 text-rose-600' : 'bg-green-50 text-green-600')}>{ch > 0 ? '+' : ''}{ch}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
