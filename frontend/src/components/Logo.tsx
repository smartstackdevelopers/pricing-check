import { Link } from 'react-router-dom';
import { cn, APP_NAME } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('h-8 w-8', className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="#4F46E5" />
      <path d="M7 21l6-6 4 4 8-9" fill="none" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ to = '/', dark, collapsed }: { to?: string; dark?: boolean; collapsed?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label={`${APP_NAME} home`}>
      <LogoMark />
      {!collapsed && <span className={cn('text-lg font-extrabold tracking-tight', dark ? 'text-white' : 'text-slate-900')}>{APP_NAME}</span>}
    </Link>
  );
}
