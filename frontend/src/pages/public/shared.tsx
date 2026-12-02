import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

export function PageHero({ eyebrow, title, subtitle, children }: { eyebrow: string; title: ReactNode; subtitle: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-navy py-20 text-white">
      <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-primary-600/30 blur-3xl" />
      <div className="absolute -bottom-32 left-10 h-72 w-72 rounded-full bg-violet-600/25 blur-3xl" />
      <div className="container-page relative text-center">
        <span className="inline-block rounded-full bg-orange-600 px-4 py-1.5 text-xs font-bold uppercase tracking-wider">{eyebrow}</span>
        <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl">{title}</h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-300">{subtitle}</p>
        {children}
      </div>
    </section>
  );
}

export function SectionTitle({ eyebrow, title, subtitle, center = true }: { eyebrow?: string; title: ReactNode; subtitle?: ReactNode; center?: boolean }) {
  return (
    <div className={cn('max-w-2xl', center && 'mx-auto text-center')}>
      {eyebrow && <p className="text-sm font-bold uppercase tracking-wider text-primary-600">{eyebrow}</p>}
      <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{title}</h2>
      {subtitle && <p className="mt-4 text-lg text-slate-500">{subtitle}</p>}
    </div>
  );
}

export function CtaBand() {
  return (
    <section className="container-page py-20">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-indigo-900 to-primary-700 px-8 py-14 text-center text-white">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-amber-400/20 blur-3xl" />
        <h2 className="relative text-3xl font-extrabold text-white sm:text-4xl">Stop checking competitor prices by hand.</h2>
        <p className="relative mx-auto mt-4 max-w-xl text-lg text-indigo-100">Start your 14-day free trial. No credit card required. Set up in under 3 minutes.</p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" variant="accent" to="/register" iconRight={<ArrowRight className="h-4 w-4" />}>Start free trial</Button>
          <Button size="lg" variant="white" to="/contact">Talk to sales</Button>
        </div>
      </div>
    </section>
  );
}

export const tone = (i: number) =>
  ['bg-primary-600', 'bg-teal-600', 'bg-orange-600', 'bg-violet-600', 'bg-sky-600', 'bg-rose-600', 'bg-green-600', 'bg-pink-600'][i % 8]!;
