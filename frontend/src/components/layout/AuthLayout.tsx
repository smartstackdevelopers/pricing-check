import { lazy, Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { BellRing, LineChart, ShieldCheck } from 'lucide-react';
import { CompanyCredit, Logo } from '@/components/Logo';

// Lazy so the chart library is not part of the initial bundle (the panel is desktop-only anyway).
const HeroChart = lazy(() => import('@/pages/public/HeroChart').then((m) => ({ default: m.HeroChart })));

export default function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-navy p-10 text-white lg:flex lg:flex-col">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-primary-600/30 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-violet-600/30 blur-3xl" />
        <Logo dark />
        <div className="relative mt-auto">
          <h2 className="text-3xl font-extrabold leading-tight text-white">
            Know every price move <br />
            <span className="text-amber-400">of your competitors.</span>
          </h2>
          <ul className="mt-6 space-y-3 text-sm text-slate-300">
            <li className="flex items-center gap-3"><LineChart className="h-5 w-5 text-teal-400" /> Automatic price collection on schedule</li>
            <li className="flex items-center gap-3"><BellRing className="h-5 w-5 text-amber-400" /> Instant alerts when prices change</li>
            <li className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-primary-300" /> Your data isolated and secure</li>
          </ul>
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-4">
            <Suspense fallback={<div className="h-[180px]" />}>
              <HeroChart compact />
            </Suspense>
          </div>
          <CompanyCredit dark className="mt-8" />
        </div>
      </aside>
      <main className="flex flex-col bg-white">
        <div className="p-6 lg:hidden"><Logo /></div>
        <div className="flex flex-1 items-center justify-center px-6 py-10">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </div>
        <div className="pb-6 text-center lg:hidden"><CompanyCredit /></div>
      </main>
    </div>
  );
}
