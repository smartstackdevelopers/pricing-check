import { Link } from 'react-router-dom';
import { cn, APP_NAME } from '@/lib/utils';

/** Smart Stack Developers "S" mark (public/logo-mark.png, transparent background). */
export function LogoMark({ className }: { className?: string }) {
  return <img src="/logo-mark.png" alt="" aria-hidden width={32} height={32} className={cn('h-8 w-8 shrink-0 object-contain', className)} />;
}

/** Mark + two-line wordmark, matching the Smart Stack Developers logo. */
export function Logo({ to = '/', dark, collapsed }: { to?: string; dark?: boolean; collapsed?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label={`${APP_NAME} home`}>
      <LogoMark className="h-9 w-9" />
      {!collapsed && (
        <span className="flex flex-col leading-none">
          <span className={cn('text-[17px] font-extrabold tracking-tight', dark ? 'text-white' : 'text-slate-900')}>Smart Stack</span>
          <span className={cn('mt-1 text-[10px] font-semibold uppercase tracking-[0.28em]', dark ? 'text-slate-400' : 'text-slate-500')}>Developers</span>
        </span>
      )}
    </Link>
  );
}
