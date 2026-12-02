import { useId } from 'react';
import { Link } from 'react-router-dom';
import { cn, APP_NAME, COMPANY_NAME } from '@/lib/utils';

/** Price Monitor mark: rising price line in a rounded tile (same artwork as public/favicon.svg). */
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('h-8 w-8 shrink-0', className)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4F46E5" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${id})`} />
      <path d="M7 22.5 12.5 16.5 16.5 19.5 24 11.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 11.5H24v4.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12.5" cy="16.5" r="1.9" fill="#FBBF24" />
      <path d="M7 26h18" stroke="#fff" strokeOpacity=".35" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** Product logo: mark + "Price Monitor" with a small "by Smart Stack Developers" line. */
export function Logo({ to = '/', dark, collapsed }: { to?: string; dark?: boolean; collapsed?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label={`${APP_NAME} home`}>
      <LogoMark className="h-9 w-9" />
      {!collapsed && (
        <span className="flex flex-col leading-none">
          <span className={cn('text-[18px] font-extrabold tracking-tight', dark ? 'text-white' : 'text-slate-900')}>
            Price<span className={dark ? 'text-primary-200' : 'text-primary-600'}>Monitor</span>
          </span>
          <span className={cn('mt-1 text-[10px] font-medium', dark ? 'text-slate-400' : 'text-slate-500')}>by {COMPANY_NAME}</span>
        </span>
      )}
    </Link>
  );
}

/** "Created by Smart Stack Developers" credit with the company's own S mark, linking to the company page. */
export function CompanyCredit({ dark, className }: { dark?: boolean; className?: string }) {
  return (
    <Link to="/smart-stack-developers" className={cn('group inline-flex items-center gap-2 text-xs', dark ? 'text-slate-400' : 'text-slate-500', className)}>
      Created by
      <img src="/logo-mark.png" alt="" aria-hidden width={18} height={18} className="h-[18px] w-[18px] object-contain" />
      <span className={cn('font-semibold group-hover:underline', dark ? 'text-slate-200' : 'text-slate-700')}>{COMPANY_NAME}</span>
    </Link>
  );
}

/** Large "Created by" band with the full company logo. */
export function CompanyBand() {
  return (
    <Link to="/smart-stack-developers" className="group flex flex-col items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-5 transition hover:border-sky-400/40 hover:bg-white/[0.06] sm:flex-row">
      <span className="flex items-center gap-4">
        <img src="/logo-mark.png" alt="" aria-hidden width={44} height={44} className="h-11 w-11 object-contain" />
        <span className="text-left">
          <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Created by</span>
          <span className="block text-lg font-extrabold text-white">Smart Stack <span className="text-sky-400">Developers</span></span>
        </span>
      </span>
      <span className="text-sm font-semibold text-sky-300 group-hover:text-sky-200">About the company →</span>
    </Link>
  );
}
