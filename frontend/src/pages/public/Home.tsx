import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BellRing, Check, ChevronDown, GitCompareArrows, History, Star, TrendingDown, Trophy } from 'lucide-react';
import { Button } from '@/components/ui';
import { PlanCard, CycleToggle } from '@/components/PlanCard';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { publicApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { BrowserFrame, CtaBand, Eyebrow, Photo, SectionTitle, photos, softTone } from './shared';
import { faqs, features, steps, testimonials } from './content';

const showcase = [
  {
    icon: <GitCompareArrows className="h-5 w-5" />,
    eyebrow: 'Price comparison',
    title: 'Know exactly where you stand on every product',
    text: 'One matrix with your price against every competitor. Cheaper and more expensive prices are highlighted, so the products that lose you sales jump out immediately.',
    bullets: ['Cheapest, middle or most expensive — per product', 'Average gap vs the lowest competitor', 'Filter by category, competitor or position'],
    img: '/screens/comparison.webp',
    url: 'app.smartstackdevelopers.com/comparison',
  },
  {
    icon: <BellRing className="h-5 w-5" />,
    eyebrow: 'Instant alerts',
    title: 'Hear about price changes before your customers do',
    text: 'Get notified in the dashboard and by email the moment a competitor raises or drops a price, runs out of stock or undercuts your target.',
    bullets: ['Increase, decrease and out-of-stock alerts', 'Per-product thresholds and mute', 'Daily or instant email digests'],
    img: '/screens/alerts.webp',
    url: 'app.smartstackdevelopers.com/alerts',
  },
  {
    icon: <History className="h-5 w-5" />,
    eyebrow: 'Price history',
    title: 'Spot competitor pricing patterns over time',
    text: 'Every check is stored. See how prices moved over weeks and months, when competitors run promotions and how low they are willing to go.',
    bullets: ['7, 30, 90 and 180-day views', 'Min, max and average per competitor', 'Export history to CSV or Excel'],
    img: '/screens/history.webp',
    url: 'app.smartstackdevelopers.com/price-history',
  },
];

const audiences = [
  { photo: photos.storeOwner, title: 'Independent store owners', text: 'Stay competitive without spending evenings checking other stores.' },
  { photo: photos.fashionStore, title: 'Fashion & lifestyle brands', text: 'Track seasonal discounts and promotions across your category.' },
  { photo: photos.warehouse, title: 'Wholesale & distributors', text: 'Monitor large catalogs and protect your margins at scale.' },
  { photo: photos.analyticsLaptop, title: 'Pricing & e-commerce teams', text: 'One shared view of the market, with reports every Monday.' },
];

export default function Home() {
  useDocumentTitle('Competitor Price Monitoring & Intelligence');
  const plans = useApi(() => publicApi.plans());
  const [cycle, setCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-white">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#eef2f7_1px,transparent_1px),linear-gradient(to_bottom,#eef2f7_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_top,black_35%,transparent_75%)]" />
        <div className="container-page relative pt-16 text-center sm:pt-24">
          <Link to="/features" className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-600 shadow-sm transition hover:border-slate-300">
            <span className="rounded-full bg-primary-600 px-2 py-0.5 text-[11px] font-semibold text-white">New</span>
            Analytics with market position and price gaps
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <h1 className="mx-auto mt-7 max-w-4xl text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-6xl">
            Know every competitor price. <span className="text-primary-600">Win every sale.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
            Smart Stack Developers checks your competitors’ product pages automatically, shows where you’re too expensive and alerts you the moment a price changes.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button size="lg" to="/register" iconRight={<ArrowRight className="h-4 w-4" />}>Start 14-day free trial</Button>
            <Button size="lg" variant="outline" to="/how-it-works">See how it works</Button>
          </div>
          <p className="mt-5 text-sm text-slate-500">No credit card required · Set up in 3 minutes · Cancel anytime</p>
        </div>

        <div className="container-page relative mt-14 pb-4">
          <div className="relative mx-auto max-w-6xl">
            <div className="absolute -inset-x-10 top-10 -z-0 h-3/4 rounded-[3rem] bg-gradient-to-b from-primary-100 via-primary-50 to-transparent blur-2xl" />
            <BrowserFrame src="/screens/dashboard.webp" alt="Smart Stack Developers dashboard with price trend, alerts and tracked products" eager className="relative" />

            <div className="absolute -left-6 top-1/3 hidden w-72 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xl lg:block">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-green-50 text-green-600"><TrendingDown className="h-5 w-5" /></span>
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">TechMart · 12 min ago</p>
                  <p className="truncate text-sm font-semibold text-slate-900">Wireless Earbuds Pro X</p>
                </div>
              </div>
              <p className="nums mt-3 text-sm"><span className="text-slate-400 line-through">$109.97</span> <span className="mx-1 text-slate-400">→</span> <span className="font-bold text-slate-900">$104.15</span> <span className="ml-1 font-semibold text-green-600">−5.3%</span></p>
            </div>

            <div className="absolute -right-6 bottom-16 hidden w-64 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xl lg:block">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600"><Trophy className="h-5 w-5" /></span>
                <div>
                  <p className="text-xs text-slate-500">Market position</p>
                  <p className="text-sm font-semibold text-slate-900">Cheapest on 5 products</p>
                </div>
              </div>
              <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-100">
                <span className="w-[14%] bg-green-500" /><span className="w-[67%] bg-amber-400" /><span className="w-[17%] bg-rose-500" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PLATFORMS + STATS */}
      <section className="border-y border-slate-200 bg-slate-50/70">
        <div className="container-page grid gap-10 py-12 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div>
            <p className="text-sm font-medium text-slate-500">Track competitors selling on</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-7 gap-y-3 text-lg font-bold tracking-tight text-slate-400">
              <span>Shopify</span><span>WooCommerce</span><span>Magento</span><span>BigCommerce</span><span>Daraz</span><span>Amazon</span>
            </div>
          </div>
          <dl className="grid grid-cols-3 divide-x divide-slate-200 text-center">
            {[['Hourly', 'checks on Enterprise'], ['14 days', 'free trial'], ['3 min', 'to set up']].map(([v, l]) => (
              <div key={l} className="px-2">
                <dt className="text-2xl font-extrabold text-slate-900">{v}</dt>
                <dd className="mt-1 text-xs text-slate-500">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* SHOWCASE */}
      <section className="py-24">
        <div className="container-page">
          <SectionTitle eyebrow="The platform" title="Everything you need to price with confidence" subtitle="Built for online retailers who can’t afford to guess what the competition charges." />
          <div className="mt-20 space-y-28">
            {showcase.map((s, i) => (
              <div key={s.title} className="grid items-center gap-12 lg:grid-cols-[1fr_1.35fr]">
                <div className={cn(i % 2 === 1 && 'lg:order-2')}>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600">{s.icon}</span>
                  <p className="mt-5 text-sm font-semibold text-primary-600">{s.eyebrow}</p>
                  <h3 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">{s.title}</h3>
                  <p className="mt-4 text-lg leading-relaxed text-slate-600">{s.text}</p>
                  <ul className="mt-6 space-y-3">
                    {s.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-3 text-slate-700"><Check className="mt-0.5 h-5 w-5 shrink-0 text-primary-600" />{b}</li>
                    ))}
                  </ul>
                </div>
                <div className={cn('relative isolate', i % 2 === 1 && 'lg:order-1')}>
                  <div className={cn('absolute -inset-4 -z-10 rounded-3xl', i % 2 ? 'bg-gradient-to-tr from-teal-50 to-primary-50' : 'bg-gradient-to-tr from-primary-50 to-violet-50')} />
                  <BrowserFrame src={s.img} alt={`${s.eyebrow} screen`} url={s.url} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHO IT'S FOR */}
      <section className="bg-slate-50 py-24">
        <div className="container-page">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <SectionTitle center={false} eyebrow="Who it’s for" title="Made for businesses that sell online" subtitle="From a single Shopify store to a wholesale catalog with thousands of SKUs." />
            <Button variant="outline" to="/features" iconRight={<ArrowRight className="h-4 w-4" />}>All features</Button>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {audiences.map((a) => (
              <figure key={a.title} className="group overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-200">
                <div className="aspect-[4/3] overflow-hidden">
                  <Photo id={a.photo} alt={a.title} w={640} h={480} className="transition duration-500 group-hover:scale-105" />
                </div>
                <figcaption className="p-5">
                  <p className="font-bold text-slate-900">{a.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{a.text}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURE GRID */}
      <section className="py-24">
        <div className="container-page">
          <SectionTitle eyebrow="Features" title="From catalog to alerts, in one place" />
          <div className="mt-14 grid gap-px overflow-hidden rounded-2xl bg-slate-200 ring-1 ring-slate-200 sm:grid-cols-2 lg:grid-cols-3">
            {features.slice(0, 6).map((f, i) => (
              <div key={f.title} className="bg-white p-8">
                <span className={cn('inline-flex h-10 w-10 items-center justify-center rounded-lg [&>svg]:h-5 [&>svg]:w-5', softTone(i))}>{f.icon}</span>
                <h3 className="mt-5 font-bold text-slate-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="relative overflow-hidden bg-navy py-24 text-white">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,.05)_1px,transparent_1px)] bg-[size:56px_56px]" />
        <div className="container-page relative grid gap-14 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <Eyebrow dark>How it works</Eyebrow>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Up and running before your coffee gets cold</h2>
            <p className="mt-4 text-lg text-slate-300">No code, no browser extensions. Add your products, paste competitor links and we handle the rest.</p>
            <ol className="mt-10 space-y-7">
              {steps.map((s, i) => (
                <li key={s.title} className="flex gap-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/5 font-bold text-white">{i + 1}</span>
                  <div>
                    <p className="font-semibold text-white">{s.title}</p>
                    <p className="mt-1 text-slate-400">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Button className="mt-10" size="lg" variant="white" to="/how-it-works" iconRight={<ArrowRight className="h-4 w-4" />}>Learn more</Button>
          </div>
          <div className="relative">
            <div className="aspect-[4/3] overflow-hidden rounded-2xl ring-1 ring-white/10">
              <Photo id={photos.team} alt="E-commerce team reviewing competitor prices" w={1100} h={825} />
            </div>
            <div className="absolute -bottom-6 left-6 right-6 rounded-xl border border-white/10 bg-white p-4 text-slate-900 shadow-2xl sm:left-auto sm:w-80">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Weekly report · Monday 08:00</p>
              <p className="mt-1 font-semibold">19 increases · 26 decreases · 8 out of stock</p>
              <p className="mt-1 text-sm text-slate-500">Sent to 4 team members</p>
            </div>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-24">
        <div className="container-page">
          <SectionTitle eyebrow="Customers" title="Pricing teams sleep better" />
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {testimonials.map((t, i) => (
              <figure key={t.name} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-7 shadow-card">
                <div className="flex gap-0.5 text-amber-400">{Array.from({ length: 5 }).map((_, k) => <Star key={k} className="h-4 w-4 fill-current" />)}</div>
                <blockquote className="mt-4 flex-1 text-[17px] leading-relaxed text-slate-700">“{t.text}”</blockquote>
                <figcaption className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-5">
                  <span className={cn('flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold', softTone(i))}>{t.name.split(' ').map((p) => p[0]).join('')}</span>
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

      {/* FAQ */}
      <section className="container-page grid gap-12 py-24 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <SectionTitle center={false} eyebrow="FAQ" title="Questions, answered" subtitle="Can’t find what you’re looking for? Our team replies within one business day." />
          <div className="mt-6 flex gap-3">
            <Button variant="outline" to="/faq">Full FAQ</Button>
            <Button variant="ghost" to="/contact">Contact us</Button>
          </div>
        </div>
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {faqs.slice(0, 5).map((f, i) => (
            <div key={f.q}>
              <button className="flex w-full items-center justify-between gap-4 py-5 text-left font-semibold text-slate-900" onClick={() => setOpenFaq(openFaq === i ? null : i)} aria-expanded={openFaq === i}>
                {f.q}
                <ChevronDown className={cn('h-5 w-5 shrink-0 text-slate-400 transition', openFaq === i && 'rotate-180')} />
              </button>
              {openFaq === i && <p className="pb-5 leading-relaxed text-slate-600">{f.a}</p>}
            </div>
          ))}
        </div>
      </section>

      <CtaBand />
    </>
  );
}
