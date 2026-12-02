import { useMemo, useState } from 'react';
import { ChevronDown, MessageCircle, Search } from 'lucide-react';
import { Button, Input, Tabs, EmptyState } from '@/components/ui';
import { useDocumentTitle } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { faqs } from './content';
import { PageHero } from './shared';

type Cat = 'All' | 'General' | 'Monitoring' | 'Billing' | 'Security';

export default function Faq() {
  useDocumentTitle('FAQ');
  const [cat, setCat] = useState<Cat>('All');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(
    () => faqs.filter((f) => (cat === 'All' || f.cat === cat) && (f.q + f.a).toLowerCase().includes(q.toLowerCase())),
    [cat, q],
  );
  return (
    <>
      <PageHero eyebrow="FAQ" title="How can we help?" subtitle="Answers to the most common questions about monitoring, billing and security.">
        <div className="mx-auto mt-8 max-w-xl">
          <Input icon={<Search className="h-4 w-4" />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions…" className="[&_input]:h-12" aria-label="Search FAQ" />
        </div>
      </PageHero>
      <section className="container-page max-w-3xl py-16">
        <Tabs<Cat>
          value={cat}
          onChange={setCat}
          tabs={(['All', 'General', 'Monitoring', 'Billing', 'Security'] as Cat[]).map((c) => ({ value: c, label: c, count: c === 'All' ? faqs.length : faqs.filter((f) => f.cat === c).length }))}
        />
        <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200">
          {list.length === 0 && <EmptyState title="No matching questions" description="Try different keywords or contact us." />}
          {list.map((f) => (
            <div key={f.q}>
              <button className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-semibold text-slate-900 hover:bg-slate-50" onClick={() => setOpen(open === f.q ? null : f.q)} aria-expanded={open === f.q}>
                <span>
                  <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-500">{f.cat}</span>
                  {f.q}
                </span>
                <ChevronDown className={cn('h-5 w-5 shrink-0 text-slate-400 transition', open === f.q && 'rotate-180')} />
              </button>
              {open === f.q && <p className="animate-fade-in px-6 pb-5 text-slate-600">{f.a}</p>}
            </div>
          ))}
        </div>
        <div className="card mt-10 flex flex-col items-center gap-4 p-8 text-center sm:flex-row sm:text-left">
          <MessageCircle className="h-10 w-10 shrink-0 text-primary-600" />
          <div className="flex-1">
            <p className="text-lg font-bold text-slate-900">Still have questions?</p>
            <p className="text-slate-500">Our team usually replies within 24 hours.</p>
          </div>
          <Button to="/contact">Contact us</Button>
        </div>
      </section>
    </>
  );
}
