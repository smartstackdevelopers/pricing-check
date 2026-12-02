import { Eye, HeartHandshake, Target, Zap } from 'lucide-react';
import { Avatar } from '@/components/ui';
import { useDocumentTitle } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { CtaBand, PageHero, Photo, SectionTitle, photos, tone } from './shared';

const values = [
  { icon: <Target />, title: 'Accuracy first', text: 'A wrong price is worse than no price. Every extraction is validated before it reaches your dashboard.' },
  { icon: <Zap />, title: 'Speed matters', text: 'Markets move fast. Alerts reach you minutes after a competitor changes a price.' },
  { icon: <HeartHandshake />, title: 'Fair & respectful', text: 'We only read public pages, respect site rules and limit our requests per domain.' },
];
const team = [
  ['Usama Ali', 'CEO & Co-founder'], ['Hina Shah', 'CTO & Co-founder'], ['Daniel Brooks', 'Head of Product'],
  ['Ayesha Noor', 'Lead Designer'], ['Bilal Ahmed', 'Data Engineering'], ['Emma Clarke', 'Customer Success'],
];

export default function About() {
  useDocumentTitle('About us');
  return (
    <>
      <PageHero image={photos.office} eyebrow="About us" title="We help online retailers price with confidence" subtitle="Built by e-commerce operators who were tired of spreadsheets and browser tabs." />
      <section className="container-page grid gap-12 py-20 lg:grid-cols-2">
        <div>
          <SectionTitle center={false} eyebrow="Our story" title="From a spreadsheet to a platform" />
          <div className="mt-6 aspect-[16/9] overflow-hidden rounded-2xl shadow-lg ring-1 ring-slate-900/5"><Photo id={photos.team} alt="Our team at work" w={1000} h={562} /></div>
          <div className="mt-6 space-y-4 leading-relaxed text-slate-600">
            <p>We started as an online electronics store. Every Monday, two people spent the whole day visiting competitor websites and copying prices into a spreadsheet. By Tuesday, half of it was already outdated.</p>
            <p>So we automated it — first for ourselves, then for friends running other stores. Today the platform monitors tens of thousands of competitor product pages every day for retailers of every size.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {[['41k+', 'Product pages monitored'], ['1,200+', 'Retailers'], ['97.6%', 'Check success rate'], ['24/7', 'Background monitoring']].map(([v, l], i) => (
            <div key={l} className="card p-6">
              <p className={cn('nums text-3xl font-extrabold', ['text-primary-600', 'text-teal-600', 'text-orange-600', 'text-violet-600'][i])}>{v}</p>
              <p className="mt-1 text-sm text-slate-500">{l}</p>
            </div>
          ))}
          <div className="card col-span-full flex items-start gap-4 p-6">
            <Eye className="h-8 w-8 shrink-0 text-primary-600" />
            <div>
              <p className="font-bold text-slate-900">Our mission</p>
              <p className="mt-1 text-slate-600">Give every online business — not just the giants — real-time pricing intelligence.</p>
            </div>
          </div>
        </div>
      </section>
      <section className="bg-slate-50 py-20">
        <div className="container-page">
          <SectionTitle eyebrow="Values" title="What we care about" />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {values.map((v, i) => (
              <div key={v.title} className="card p-6">
                <span className={cn('inline-flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-lg [&>svg]:h-5 [&>svg]:w-5', tone(i))}>{v.icon}</span>
                <h3 className="mt-4 text-lg font-bold">{v.title}</h3>
                <p className="mt-2 text-slate-500">{v.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="container-page py-20">
        <SectionTitle eyebrow="Team" title="The people behind the platform" />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {team.map(([n, r]) => (
            <div key={n} className="card flex items-center gap-4 p-5">
              <Avatar name={n!} size="lg" />
              <div>
                <p className="font-bold text-slate-900">{n}</p>
                <p className="text-sm text-slate-500">{r}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <CtaBand />
    </>
  );
}
