import { Check, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui';
import { useDocumentTitle } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { CtaBand, PageHero, SectionTitle, tone } from './shared';
import { features } from './content';

const upcoming = ['AI-powered pricing recommendations', 'Automatic competitor product matching', 'Shopify integration', 'WooCommerce integration', 'Automated repricing', 'Public API access', 'Mobile application'];

function FeatureVisual({ i }: { i: number }) {
  const bars = [62, 80, 45, 92, 70];
  return (
    <div className="card relative overflow-hidden p-6">
      <div className={cn('absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-20 blur-2xl', tone(i))} />
      <div className="flex items-end gap-3" style={{ height: 160 }}>
        {bars.map((b, k) => (
          <div key={k} className={cn('flex-1 rounded-t-lg opacity-90', k === (i % 5) ? tone(i) : 'bg-slate-200')} style={{ height: `${(b + i * 7) % 100 || 40}%` }} />
        ))}
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-2.5 w-2/3 rounded bg-slate-200" />
        <div className="h-2.5 w-1/2 rounded bg-slate-100" />
      </div>
    </div>
  );
}

export default function Features() {
  useDocumentTitle('Features');
  return (
    <>
      <PageHero eyebrow="Features" title="Every tool you need for competitor price intelligence" subtitle="Collect, compare, analyze and act — automatically." />
      <section className="container-page space-y-20 py-20">
        {features.map((f, i) => (
          <div key={f.title} className={cn('grid items-center gap-10 lg:grid-cols-2', i % 2 && 'lg:[&>*:first-child]:order-2')}>
            <div>
              <span className={cn('inline-flex h-12 w-12 items-center justify-center rounded-xl text-white [&>svg]:h-6 [&>svg]:w-6', tone(i))}>{f.icon}</span>
              <h2 className="mt-4 text-3xl font-extrabold text-slate-900">{f.title}</h2>
              <p className="mt-3 text-lg text-slate-500">{f.text}</p>
              <ul className="mt-5 space-y-2">
                {f.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-slate-700"><Check className="h-5 w-5 text-green-600" /> {b}</li>
                ))}
              </ul>
            </div>
            <FeatureVisual i={i} />
          </div>
        ))}
      </section>
      <section className="bg-slate-50 py-20">
        <div className="container-page">
          <SectionTitle eyebrow="Roadmap" title="Coming soon" subtitle="Features we are building next, based on customer feedback." />
          <div className="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-3">
            {upcoming.map((u) => (
              <Badge key={u} tone="purple" className="!px-4 !py-2 !text-sm"><Sparkles className="h-3.5 w-3.5" /> {u}</Badge>
            ))}
          </div>
          <p className="mx-auto mt-8 max-w-2xl text-center text-sm text-slate-500">
            Supported websites: we start with stores that publish structured product data plus a curated list of sites with dedicated rules. New sites are added continuously.
          </p>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
