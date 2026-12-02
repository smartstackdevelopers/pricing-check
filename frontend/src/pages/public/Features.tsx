import { Check, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui';
import { useDocumentTitle } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { BrowserFrame, CtaBand, PageHero, Photo, SectionTitle, photos, tone } from './shared';
import { features } from './content';

const upcoming = ['AI-powered pricing recommendations', 'Automatic competitor product matching', 'Shopify integration', 'WooCommerce integration', 'Automated repricing', 'Public API access', 'Mobile application'];

/** Real product screens where we have one, photos for the rest. */
const visuals: ({ screen: string; url: string } | { photo: string; alt: string })[] = [
  { photo: photos.warehouse, alt: 'Warehouse with a large product catalog' },
  { screen: '/screens/product.webp', url: 'app.smartstackdevelopers.com/products/wireless-earbuds-pro-x' },
  { photo: photos.analyticsLaptop, alt: 'Laptop showing price analytics' },
  { screen: '/screens/comparison.webp', url: 'app.smartstackdevelopers.com/comparison' },
  { screen: '/screens/history.webp', url: 'app.smartstackdevelopers.com/price-history' },
  { screen: '/screens/alerts.webp', url: 'app.smartstackdevelopers.com/alerts' },
  { photo: photos.meeting, alt: 'Team reviewing a weekly pricing report' },
  { screen: '/screens/dashboard.webp', url: 'app.smartstackdevelopers.com/dashboard' },
  { photo: photos.office, alt: 'Smart Stack Developers office' },
];

function FeatureVisual({ i, title }: { i: number; title: string }) {
  const v = visuals[i % visuals.length]!;
  return (
    <div className="relative isolate">
      <div className={cn('absolute -inset-4 -z-10 rounded-3xl', i % 2 ? 'bg-gradient-to-tr from-teal-50 to-primary-50' : 'bg-gradient-to-tr from-primary-50 to-violet-50')} />
      {'screen' in v ? (
        <BrowserFrame src={v.screen} alt={`${title} screen`} url={v.url} />
      ) : (
        <div className="aspect-[16/10] overflow-hidden rounded-xl shadow-xl ring-1 ring-slate-900/5"><Photo id={v.photo} alt={v.alt} w={1100} h={690} /></div>
      )}
    </div>
  );
}

export default function Features() {
  useDocumentTitle('Features');
  return (
    <>
      <PageHero eyebrow="Features" title="Every tool you need for competitor price intelligence" subtitle="Collect, compare, analyze and act — automatically." />
      <section className="container-page space-y-28 py-24">
        {features.map((f, i) => (
          <div key={f.title} className={cn('grid items-center gap-10 lg:grid-cols-2', i % 2 && 'lg:[&>*:first-child]:order-2')}>
            <div>
              <span className={cn('inline-flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-lg [&>svg]:h-6 [&>svg]:w-6', tone(i))}>{f.icon}</span>
              <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900">{f.title}</h2>
              <p className="mt-3 text-lg leading-relaxed text-slate-600">{f.text}</p>
              <ul className="mt-6 space-y-3">
                {f.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-3 text-slate-700"><Check className="h-5 w-5 text-primary-600" /> {b}</li>
                ))}
              </ul>
            </div>
            <FeatureVisual i={i} title={f.title} />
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
