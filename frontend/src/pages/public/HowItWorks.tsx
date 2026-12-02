import { Bell, Database, Globe, Link2, Package, Repeat, Search, ShieldCheck, TrendingUp } from 'lucide-react';
import { useDocumentTitle } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import * as db from '@/mock/seed';
import { CtaBand, PageHero, SectionTitle, photos, tone } from './shared';
import { steps } from './content';

const engine = [
  { icon: <Package />, t: 'You add a product' }, { icon: <Link2 />, t: 'You add competitor URL' }, { icon: <ShieldCheck />, t: 'URL is validated' },
  { icon: <Repeat />, t: 'Monitoring task is scheduled' }, { icon: <Globe />, t: 'Worker opens public page' }, { icon: <Search />, t: 'Price & stock extracted' },
  { icon: <Database />, t: 'Saved to price history' }, { icon: <TrendingUp />, t: 'Compared with last price' }, { icon: <Bell />, t: 'Alert if it changed' },
];

export default function HowItWorks() {
  useDocumentTitle('How it works');
  return (
    <>
      <PageHero image={photos.storeOwner} eyebrow="How it works" title="From product URL to price alert — automatically" subtitle="Four steps for you. The rest runs in the background, around the clock." />
      <section className="container-page py-20">
        <div className="relative mx-auto max-w-3xl">
          <div className="absolute bottom-4 left-6 top-4 w-0.5 bg-slate-200" />
          {steps.map((s, i) => (
            <div key={s.title} className="relative flex gap-6 pb-12 last:pb-0">
              <span className={cn('relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white shadow-lg', tone(i))}>{i + 1}</span>
              <div className="card flex-1 p-6">
                <h3 className="text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-slate-500">{s.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="bg-slate-50 py-20">
        <div className="container-page">
          <SectionTitle eyebrow="Under the hood" title="The price monitoring engine" subtitle="Every step runs in the background, so the app always stays fast." />
          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            {engine.map((e, i) => (
              <div key={e.t} className="card flex items-center gap-4 p-5">
                <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white [&>svg]:h-5 [&>svg]:w-5', i < 3 ? 'bg-primary-600' : i < 6 ? 'bg-teal-600' : 'bg-orange-600')}>{e.icon}</span>
                <div>
                  <p className="text-xs font-semibold text-slate-400">Step {i + 1}</p>
                  <p className="font-semibold text-slate-900">{e.t}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="container-page py-20">
        <SectionTitle eyebrow="Frequency" title="How often we check prices" />
        <div className="mx-auto mt-10 max-w-3xl overflow-hidden rounded-2xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50"><tr><th className="th">Plan</th><th className="th">Check interval</th><th className="th">Price history</th><th className="th">Manual “Check now”</th></tr></thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {db.plans.map((p) => (
                <tr key={p.id}>
                  <td className="td font-semibold text-slate-900">{p.name}</td>
                  <td className="td">{p.checkIntervalHours === 1 ? 'Down to hourly' : `Every ${p.checkIntervalHours} hours`}</td>
                  <td className="td">{p.historyDays === null ? 'Unlimited' : p.historyDays >= 365 ? `${p.historyDays / 365} year${p.historyDays > 365 ? 's' : ''}` : `${p.historyDays} days`}</td>
                  <td className="td">Yes</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mx-auto mt-8 max-w-3xl rounded-2xl border-l-4 border-amber-500 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-bold">Fair monitoring</p>
          <p className="mt-1">We only read publicly available product pages, respect robots.txt and website terms, and apply per-domain request limits. Different websites have different structures; we show you up front whether a site is supported.</p>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
