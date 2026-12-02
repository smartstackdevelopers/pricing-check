import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Plan } from '@/types';
import { cn } from '@/lib/utils';

export function planPrice(plan: Plan, cycle: 'MONTHLY' | 'YEARLY') {
  if (plan.priceMonthly === null) return null;
  return cycle === 'YEARLY' ? Math.round((plan.priceYearly ?? plan.priceMonthly * 10) / 12) : plan.priceMonthly;
}

export function PlanCard({ plan, cycle, action, current, dark }: { plan: Plan; cycle: 'MONTHLY' | 'YEARLY'; action: ReactNode; current?: boolean; dark?: boolean }) {
  const price = planPrice(plan, cycle);
  return (
    <div
      className={cn(
        'relative flex h-full flex-col rounded-2xl border bg-white p-6 transition',
        plan.popular ? 'border-primary-500 shadow-xl shadow-primary-600/10 ring-1 ring-primary-500' : 'border-slate-200 shadow-card hover:shadow-md',
        dark && 'bg-white',
      )}
    >
      {plan.popular && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary-600 px-3 py-1 text-xs font-bold text-white">Most popular</span>}
      {current && <span className="absolute -top-3 right-4 rounded-full bg-green-600 px-3 py-1 text-xs font-bold text-white">Current plan</span>}
      <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
      <p className="mt-1 min-h-[40px] text-sm text-slate-500">{plan.description}</p>
      <div className="mt-5 flex items-end gap-1">
        {price === null ? (
          <span className="text-3xl font-extrabold text-slate-900">Custom</span>
        ) : (
          <>
            <span className="nums text-4xl font-extrabold text-slate-900">${price}</span>
            <span className="mb-1 text-sm text-slate-500">/ month</span>
          </>
        )}
      </div>
      <p className="mt-1 h-4 text-xs text-slate-500">{price !== null && cycle === 'YEARLY' ? `Billed $${plan.priceYearly} yearly` : price !== null ? 'Billed monthly' : 'Tailored to your catalog'}</p>
      <div className="mt-6">{action}</div>
      <ul className="mt-6 space-y-2.5 text-sm">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-slate-600">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" /> {f}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CycleToggle({ cycle, onChange }: { cycle: 'MONTHLY' | 'YEARLY'; onChange: (c: 'MONTHLY' | 'YEARLY') => void }) {
  return (
    <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1 shadow-sm">
      {(['MONTHLY', 'YEARLY'] as const).map((c) => (
        <button
          key={c}
          onClick={() => onChange(c)}
          className={cn('rounded-full px-4 py-1.5 text-sm font-semibold transition', cycle === c ? 'bg-primary-600 text-white' : 'text-slate-600 hover:text-slate-900')}
        >
          {c === 'MONTHLY' ? 'Monthly' : 'Yearly'}
          {c === 'YEARLY' && <span className={cn('ml-1.5 rounded-full px-1.5 py-0.5 text-[10px]', cycle === c ? 'bg-white/20' : 'bg-green-100 text-green-700')}>2 months free</span>}
        </button>
      ))}
    </div>
  );
}
