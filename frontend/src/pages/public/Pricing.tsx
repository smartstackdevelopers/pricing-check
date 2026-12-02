import { useState, Fragment } from 'react';
import { Check, Minus } from 'lucide-react';
import { Button, Skeleton } from '@/components/ui';
import { CycleToggle, PlanCard } from '@/components/PlanCard';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { publicApi } from '@/lib/api';
import { faqs } from './content';
import { CtaBand, PageHero } from './shared';

const matrix: [string, (string | boolean)[]][] = [
  ['Products', ['25', '100', '500', 'Custom']],
  ['Competitor URLs', ['75', '400', '2,500', 'Unlimited']],
  ['Check frequency', ['24 h', '12 h', '6 h', 'Hourly']],
  ['Price history', ['90 days', '1 year', '2 years', 'Unlimited']],
  ['Dashboard & email alerts', [true, true, true, true]],
  ['CSV exports', [true, true, true, true]],
  ['Excel exports', [false, true, true, true]],
  ['Scheduled email reports', [false, true, true, true]],
  ['Advanced analytics', [false, false, true, true]],
  ['Team members', ['1', '3', '10', 'Unlimited']],
  ['Custom site rules', [false, false, false, true]],
  ['API access', [false, false, false, true]],
  ['Support', ['Email', 'Email', 'Priority', 'Dedicated manager']],
];

export default function Pricing() {
  useDocumentTitle('Pricing');
  const [cycle, setCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const { data: plans, loading } = useApi(() => publicApi.plans());
  return (
    <>
      <PageHero eyebrow="Pricing" title="Plans based on the products you monitor" subtitle="Start with a 14-day free trial. Upgrade, downgrade or cancel at any time.">
        <div className="mt-8 flex justify-center"><CycleToggle cycle={cycle} onChange={setCycle} /></div>
      </PageHero>
      <section className="container-page -mt-10 grid gap-6 pb-16 md:grid-cols-2 xl:grid-cols-4">
        {loading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[480px] rounded-2xl" />)}
        {plans?.map((p) => (
          <PlanCard key={p.id} plan={p} cycle={cycle} action={
            p.priceMonthly === null
              ? <Button variant="outline" block to="/contact?topic=Enterprise">Contact sales</Button>
              : <Button variant={p.popular ? 'primary' : 'outline'} block to={`/register?plan=${p.slug}&cycle=${cycle.toLowerCase()}`}>Choose {p.name}</Button>
          } />
        ))}
      </section>
      <section className="container-page pb-20">
        <h2 className="text-center text-3xl font-extrabold">Compare all features</h2>
        <div className="scrollbar-thin mt-10 overflow-x-auto rounded-2xl border border-slate-200">
          <table className="min-w-[720px] w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="th w-1/3">Feature</th>
                {['Starter', 'Growth', 'Business', 'Enterprise'].map((n) => <th key={n} className="th text-center">{n}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {matrix.map(([label, vals]) => (
                <tr key={label}>
                  <td className="td font-medium text-slate-800">{label}</td>
                  {vals.map((v, i) => (
                    <td key={i} className="td text-center">
                      {v === true ? <Check className="mx-auto h-5 w-5 text-green-600" aria-label="Included" /> : v === false ? <Minus className="mx-auto h-5 w-5 text-slate-300" aria-label="Not included" /> : <span className="font-semibold text-slate-700">{v}</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-center text-xs text-slate-400">Prices in USD. Final plans and limits are confirmed after market validation.</p>
      </section>
      <section className="bg-slate-50 py-20">
        <div className="container-page max-w-3xl">
          <h2 className="text-center text-3xl font-extrabold">Billing questions</h2>
          <dl className="mt-10 space-y-6">
            {faqs.filter((f) => f.cat === 'Billing').map((f) => (
              <Fragment key={f.q}>
                <div className="card p-6">
                  <dt className="font-bold text-slate-900">{f.q}</dt>
                  <dd className="mt-2 text-slate-600">{f.a}</dd>
                </div>
              </Fragment>
            ))}
          </dl>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
