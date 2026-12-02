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

/** "A product of Smart Stack Developers" credit with the company's own S mark. */
export function CompanyCredit({ dark, className }: { dark?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-xs', dark ? 'text-slate-400' : 'text-slate-500', className)}>
      A product of
      <img src="/logo-mark.png" alt="" aria-hidden width={16} height={16} className="h-4 w-4 object-contain" />
      <span className={cn('font-semibold', dark ? 'text-slate-200' : 'text-slate-700')}>{COMPANY_NAME}</span>
    </span>
  );
}
