import { ArrowRight, BarChart3, Check, Code2, Cpu, LayoutTemplate, Rocket, Search, ShoppingCart, Smartphone, Wrench } from 'lucide-react';
import { Button } from '@/components/ui';
import { LogoMark } from '@/components/Logo';
import { useDocumentTitle } from '@/lib/hooks';
import { cn, COMPANY_NAME } from '@/lib/utils';
import { SectionTitle, tone } from './shared';

const services = [
  { icon: <Code2 />, title: 'Custom web applications', text: 'Business software built around the way your team actually works — dashboards, portals and internal tools.' },
  { icon: <Rocket />, title: 'SaaS products', text: 'From idea to subscription product: accounts, billing, admin panels and everything in between.' },
  { icon: <ShoppingCart />, title: 'E-commerce solutions', text: 'Stores, integrations and tools that help online retailers sell more and work less.' },
  { icon: <Smartphone />, title: 'Mobile apps', text: 'Fast, reliable apps for iOS and Android that share one codebase with your web platform.' },
  { icon: <Cpu />, title: 'Data & automation', text: 'Data collection, background jobs, reports and automated workflows that replace manual work.' },
  { icon: <LayoutTemplate />, title: 'UI / UX design', text: 'Clean, modern interfaces designed for real users on every screen size.' },
];

const process = [
  { icon: <Search />, title: 'Discover', text: 'We learn your business, your users and the problem worth solving.' },
  { icon: <LayoutTemplate />, title: 'Design', text: 'Screens and flows you can click through before any code is written.' },
  { icon: <Code2 />, title: 'Build', text: 'Short sprints with working software you can review every step of the way.' },
  { icon: <Wrench />, title: 'Launch & support', text: 'Deployment, monitoring and ongoing improvements after go-live.' },
];

const stack = ['React', 'TypeScript', 'Node.js', 'NestJS', 'PostgreSQL', 'Redis', 'Tailwind CSS', 'React Native', 'Docker', 'Cloud hosting'];

export default function Company() {
  useDocumentTitle(COMPANY_NAME);
  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-sky-500/25 blur-3xl" />
        <div className="absolute -bottom-32 left-10 h-80 w-80 rounded-full bg-primary-600/30 blur-3xl" />
        <div className="container-page relative py-20 text-center">
          <img src="/logo-mark.png" alt="" aria-hidden width={96} height={96} className="mx-auto h-24 w-24 object-contain drop-shadow-[0_10px_30px_rgba(56,189,248,.35)]" />
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.3em] text-sky-300">The company behind Price Monitor</p>
          <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Smart Stack <span className="text-sky-400">Developers</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-300">
            We design and build software products and custom solutions for growing businesses — from the first idea to launch and beyond.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button size="lg" variant="accent" to="/contact?topic=Sales" iconRight={<ArrowRight className="h-4 w-4" />}>Start a project</Button>
            <Button size="lg" variant="white" to="/">See Price Monitor</Button>
          </div>
        </div>
      </section>

      {/* WHO WE ARE */}
      <section className="container-page grid items-center gap-12 py-20 lg:grid-cols-2">
        <div>
          <SectionTitle center={false} eyebrow="Who we are" title="A software team that builds products, not just projects" />
          <div className="mt-6 space-y-4 text-slate-600">
            <p>{COMPANY_NAME} is a software development company. We combine product thinking, design and engineering to turn business problems into reliable, easy-to-use software.</p>
            <p>Price Monitor is one of our own products: we built it because online retailers needed a simple way to keep track of competitor prices without spreadsheets and manual checks.</p>
          </div>
          <ul className="mt-6 space-y-3">
            {['Modern, maintainable code', 'Clear communication and regular demos', 'Long-term support after launch'].map((t) => (
              <li key={t} className="flex items-center gap-3 text-slate-700"><Check className="h-5 w-5 text-green-600" /> {t}</li>
            ))}
          </ul>
        </div>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-indigo-900 to-sky-800 p-8 text-white shadow-2xl">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl" />
          <p className="relative text-sm font-semibold uppercase tracking-wider text-sky-300">Our product</p>
          <div className="relative mt-4 flex items-center gap-3">
            <LogoMark className="h-12 w-12" />
            <div>
              <p className="text-2xl font-extrabold">Price Monitor</p>
              <p className="text-sm text-slate-300">Competitor price monitoring for e-commerce</p>
            </div>
          </div>
          <ul className="relative mt-6 space-y-2.5 text-sm text-slate-200">
            {['Automatic competitor price collection', 'Instant alerts and price history', 'Comparison, analytics and reports'].map((t) => (
              <li key={t} className="flex items-center gap-2"><BarChart3 className="h-4 w-4 text-sky-300" /> {t}</li>
            ))}
          </ul>
          <Button className="relative mt-8" variant="white" to="/features" iconRight={<ArrowRight className="h-4 w-4" />}>Explore Price Monitor</Button>
        </div>
      </section>

      {/* SERVICES */}
      <section className="bg-slate-50 py-20">
        <div className="container-page">
          <SectionTitle eyebrow="What we do" title="Services" subtitle="One team for design, development and support." />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s, i) => (
              <div key={s.title} className="card p-6 transition hover:-translate-y-0.5 hover:shadow-lg">
                <span className={cn('inline-flex h-11 w-11 items-center justify-center rounded-xl text-white [&>svg]:h-5 [&>svg]:w-5', tone(i))}>{s.icon}</span>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-slate-500">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PROCESS */}
      <section className="container-page py-20">
        <SectionTitle eyebrow="How we work" title="From idea to launch in four steps" />
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {process.map((p, i) => (
            <div key={p.title} className="relative">
              <span className={cn('flex h-12 w-12 items-center justify-center rounded-full text-white [&>svg]:h-5 [&>svg]:w-5', tone(i))}>{p.icon}</span>
              {i < 3 && <span className="absolute left-14 right-0 top-6 hidden h-0.5 bg-slate-200 lg:block" />}
              <h3 className="mt-4 text-lg font-bold">{i + 1}. {p.title}</h3>
              <p className="mt-2 text-slate-500">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* STACK */}
      <section className="bg-slate-50 py-16">
        <div className="container-page text-center">
          <p className="text-sm font-bold uppercase tracking-wider text-primary-600">Technologies we use</p>
          <div className="mx-auto mt-6 flex max-w-3xl flex-wrap justify-center gap-3">
            {stack.map((t) => <span key={t} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm">{t}</span>)}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-page py-20">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-indigo-900 to-sky-800 px-8 py-14 text-center text-white">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />
          <img src="/logo-mark.png" alt="" aria-hidden className="relative mx-auto h-14 w-14 object-contain" />
          <h2 className="relative mt-5 text-3xl font-extrabold text-white sm:text-4xl">Have a project in mind?</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-lg text-slate-300">Tell us what you want to build. We’ll get back to you within one business day.</p>
          <div className="relative mt-8 flex justify-center">
            <Button size="lg" variant="accent" to="/contact?topic=Sales" iconRight={<ArrowRight className="h-4 w-4" />}>Contact {COMPANY_NAME}</Button>
          </div>
        </div>
      </section>
    </>
  );
}
