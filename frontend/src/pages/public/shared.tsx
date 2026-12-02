import type { ReactNode } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

/** Royalty-free photos (Unsplash licence) served from the Unsplash CDN. */
export const photos = {
  storeOwner: '1556740738-b6a63e27c4df',
  fashionStore: '1441986300917-64674bd600d8',
  warehouse: '1586528116311-ad8dd3c8310d',
  analyticsLaptop: '1460925895917-afdab827c52f',
  team: '1522071820081-009f0129c71c',
  office: '1556761175-b413da4baf72',
  meeting: '1600880292203-757bb62b4baf',
  shopCounter: '1556742049-0cfed4f6a45d',
} as const;

export const photoUrl = (id: string, w = 1200, h?: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}${h ? `&h=${h}` : ''}&q=75`;

export function Photo({ id, alt, w = 1200, h, className }: { id: string; alt: string; w?: number; h?: number; className?: string }) {
  return <img src={photoUrl(id, w, h)} alt={alt} loading="lazy" decoding="async" className={cn('h-full w-full object-cover', className)} />;
}

/** Product screenshot inside a minimal browser window. */
export function BrowserFrame({ src, alt, url = 'app.smartstackdevelopers.com/dashboard', className, eager }: { src: string; alt: string; url?: string; className?: string; eager?: boolean }) {
  return (
    <div className={cn('overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_30px_80px_-20px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/5', className)}>
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <span className="mx-auto hidden w-1/2 truncate rounded-md bg-white px-3 py-0.5 text-center text-[11px] text-slate-400 ring-1 ring-slate-200 sm:block">{url}</span>
      </div>
      <img src={src} alt={alt} width={1920} height={1200} loading={eager ? 'eager' : 'lazy'} decoding="async" className="block h-auto w-full" />
    </div>
  );
}

export function Eyebrow({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em]', dark ? 'text-primary-200' : 'text-primary-600')}>
      <span className={cn('h-px w-6', dark ? 'bg-primary-200' : 'bg-primary-600')} />
      {children}
    </span>
  );
}

export function PageHero({ eyebrow, title, subtitle, children, image }: { eyebrow: string; title: ReactNode; subtitle: ReactNode; children?: ReactNode; image?: string }) {
  return (
    <section className="relative overflow-hidden bg-navy text-white">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,.04)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]" />
      <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-primary-600/40 blur-3xl motion-safe:animate-blob" />
      <div className="absolute -bottom-32 left-10 h-80 w-80 rounded-full bg-fuchsia-600/25 blur-3xl motion-safe:animate-blob [animation-delay:-6s]" />
      <div className={cn('container-page relative py-20', image ? 'grid items-center gap-12 lg:grid-cols-2' : 'text-center')}>
        <div className="motion-safe:animate-rise-in">
          <span className="inline-flex items-center rounded-full bg-gradient-to-r from-orange-500 via-pink-500 to-violet-500 bg-[length:200%_200%] px-4 py-1.5 text-xs font-bold uppercase tracking-wider shadow-lg shadow-pink-500/20 motion-safe:animate-gradient-x">{eyebrow}</span>
          <h1 className={cn('mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl', !image && 'mx-auto max-w-3xl')}>{title}</h1>
          <p className={cn('mt-5 text-lg leading-relaxed text-slate-300', image ? 'max-w-xl' : 'mx-auto max-w-2xl')}>{subtitle}</p>
          {children}
        </div>
        {image && (
          <div className="relative hidden motion-safe:animate-rise-in lg:block">
            <div className="absolute -inset-1.5 rounded-[1.4rem] bg-gradient-to-br from-primary-500/60 via-fuchsia-500/40 to-amber-400/50 blur-lg" />
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl ring-1 ring-white/10">
              <Photo id={image} alt="" w={1100} h={825} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function SectionTitle({ eyebrow, title, subtitle, center = true }: { eyebrow?: string; title: ReactNode; subtitle?: ReactNode; center?: boolean }) {
  return (
    <div className={cn('max-w-2xl', center && 'mx-auto text-center')}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{title}</h2>
      {subtitle && <p className="mt-4 text-lg leading-relaxed text-slate-600">{subtitle}</p>}
    </div>
  );
}

export function CtaBand() {
  return (
    <section className="container-page py-20">
      <div className="relative overflow-hidden rounded-3xl bg-navy shadow-2xl shadow-primary-900/30">
        <div className="absolute inset-0 opacity-30">
          <Photo id={photos.shopCounter} alt="" w={1600} h={700} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-br from-navy via-indigo-900/95 to-primary-700/80" />
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-amber-400/25 blur-3xl motion-safe:animate-blob" />
        <div className="absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-fuchsia-500/25 blur-3xl motion-safe:animate-blob [animation-delay:-7s]" />
        <div className="relative grid gap-8 px-8 py-14 sm:px-12 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Stop checking competitor prices by hand.</h2>
            <p className="mt-4 max-w-xl text-lg text-slate-300">Start your 14-day free trial. Set up your first products in under 3 minutes.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" variant="accent" className="shadow-lg shadow-orange-500/30" to="/register" iconRight={<ArrowRight className="h-4 w-4" />}>Start free trial</Button>
              <Button size="lg" variant="white" to="/contact">Talk to sales</Button>
            </div>
          </div>
          <ul className="space-y-3 text-sm text-slate-200">
            {['No credit card required', 'Email alerts on every plan', 'Cancel anytime'].map((t) => (
              <li key={t} className="flex items-center gap-3"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10"><Check className="h-3.5 w-3.5 text-emerald-400" /></span>{t}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export const tone = (i: number) =>
  ['bg-primary-600', 'bg-teal-600', 'bg-orange-600', 'bg-violet-600', 'bg-sky-600', 'bg-rose-600', 'bg-green-600', 'bg-pink-600'][i % 8]!;

/** Soft icon tile used on light sections. */
export const softTone = (i: number) =>
  ['bg-primary-50 text-primary-600', 'bg-teal-50 text-teal-600', 'bg-orange-50 text-orange-600', 'bg-violet-50 text-violet-600', 'bg-sky-50 text-sky-600', 'bg-rose-50 text-rose-600', 'bg-green-50 text-green-600', 'bg-pink-50 text-pink-600'][i % 8]!;
