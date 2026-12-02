import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Check, ChevronRight, Inbox, Loader2, Minus, RefreshCw, X } from 'lucide-react';
import { cn, initials } from '@/lib/utils';
import { Button } from './Button';

export function Card({ children, className, title, subtitle, action, padded = true }: {
  children: ReactNode; className?: string; title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; padded?: boolean;
}) {
  return (
    <section className={cn('card min-w-0', className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            {title && <h3 className="text-[15px] font-semibold text-slate-900">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn(padded && 'p-5')}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, actions, breadcrumbs }: {
  title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; breadcrumbs?: { label: string; to?: string }[];
}) {
  return (
    <div className="mb-6">
      {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1 text-xs text-slate-500">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3 w-3" />}
          {it.to ? <Link to={it.to} className="hover:text-primary-600">{it.label}</Link> : <span className="text-slate-700">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

type Tone = 'gray' | 'indigo' | 'green' | 'red' | 'amber' | 'blue' | 'purple' | 'teal' | 'orange' | 'pink';
const tones: Record<Tone, string> = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-200',
  indigo: 'bg-primary-50 text-primary-700 ring-primary-200',
  green: 'bg-green-50 text-green-700 ring-green-200',
  red: 'bg-rose-50 text-rose-700 ring-rose-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  purple: 'bg-violet-50 text-violet-700 ring-violet-200',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200',
  orange: 'bg-orange-50 text-orange-700 ring-orange-200',
  pink: 'bg-pink-50 text-pink-700 ring-pink-200',
};

export function Badge({ tone = 'gray', children, dot, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', tones[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const statusMap: Record<string, [Tone, string]> = {
  ACTIVE: ['green', 'Active'], PAUSED: ['gray', 'Paused'], ARCHIVED: ['gray', 'Archived'], PENDING: ['blue', 'Pending'],
  FAILING: ['red', 'Failing'], UNSUPPORTED: ['amber', 'Unsupported'], IN_STOCK: ['green', 'In stock'], OUT_OF_STOCK: ['red', 'Out of stock'],
  UNKNOWN: ['gray', 'Unknown'], TRIALING: ['blue', 'Trialing'], PAST_DUE: ['red', 'Past due'], CANCELED: ['gray', 'Canceled'],
  PAID: ['green', 'Paid'], FAILED: ['red', 'Failed'], REFUNDED: ['purple', 'Refunded'], SUSPENDED: ['red', 'Suspended'],
  INVITED: ['amber', 'Invited'], READY: ['green', 'Ready'], QUEUED: ['gray', 'Queued'], PROCESSING: ['blue', 'Processing'],
  OPEN: ['blue', 'Open'], IN_PROGRESS: ['amber', 'In progress'], RESOLVED: ['green', 'Resolved'], CLOSED: ['gray', 'Closed'],
  RETRYING: ['blue', 'Retrying'], DISABLED: ['gray', 'Disabled'], completed: ['green', 'Completed'], failed: ['red', 'Failed'],
  active: ['teal', 'Active'], waiting: ['blue', 'Waiting'], delayed: ['amber', 'Delayed'], LOW: ['gray', 'Low'], MEDIUM: ['blue', 'Medium'],
  HIGH: ['amber', 'High'], URGENT: ['red', 'Urgent'], CHEAPEST: ['green', 'Cheapest'], MIDDLE: ['amber', 'Middle'],
  MOST_EXPENSIVE: ['red', 'Most expensive'], NO_DATA: ['gray', 'No data'], healthy: ['green', 'Healthy'], degraded: ['amber', 'Degraded'],
};
export function StatusPill({ status, label }: { status: string; label?: string }) {
  const [tone, text] = statusMap[status] ?? ['gray', status];
  return <Badge tone={tone} dot>{label ?? text}</Badge>;
}

export function PriceChange({ value, size = 'sm', showZero = true }: { value: number | null | undefined; size?: 'sm' | 'md'; showZero?: boolean }) {
  if (value === null || value === undefined || Number.isNaN(value)) return <span className="text-slate-400">—</span>;
  const up = value > 0.0001;
  const down = value < -0.0001;
  if (!up && !down && !showZero) return null;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  return (
    <span className={cn('nums inline-flex items-center gap-0.5 font-semibold', up ? 'text-rose-600' : down ? 'text-green-600' : 'text-slate-500', size === 'md' ? 'text-sm' : 'text-xs')}>
      <Icon className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
      {up ? '+' : ''}
      {value.toFixed(1)}%
    </span>
  );
}

const accent: Record<string, string> = {
  indigo: 'bg-primary-600', teal: 'bg-teal-600', red: 'bg-rose-600', green: 'bg-green-600', amber: 'bg-amber-500', slate: 'bg-slate-600',
  blue: 'bg-sky-600', purple: 'bg-violet-600', orange: 'bg-orange-600', pink: 'bg-pink-600',
};
export function StatCard({ label, value, icon, color = 'indigo', hint, delta, to, loading }: {
  label: string; value: ReactNode; icon?: ReactNode; color?: string; hint?: ReactNode; delta?: number; to?: string; loading?: boolean;
}) {
  const body = (
    <div className="card relative h-full overflow-hidden p-4 transition hover:shadow-md">
      <span className={cn('absolute inset-x-0 top-0 h-1', accent[color])} />
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {icon && <span className={cn('rounded-lg p-1.5 text-white', accent[color])}>{icon}</span>}
      </div>
      {loading ? <Skeleton className="mt-3 h-7 w-20" /> : <p className="nums mt-2 text-2xl font-bold text-slate-900">{value}</p>}
      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
        {delta !== undefined && <PriceChange value={delta} />}
        {hint}
      </div>
    </div>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
}

export function UsageMeter({ used, limit, label, compact }: { used: number; limit: number | null; label: string; compact?: boolean }) {
  const p = limit ? Math.min(100, (used / limit) * 100) : 8;
  const color = p >= 100 ? 'bg-rose-500' : p >= 80 ? 'bg-amber-500' : 'bg-primary-600';
  return (
    <div>
      <div className={cn('flex justify-between', compact ? 'text-[11px]' : 'text-xs')}>
        <span className="font-medium text-slate-600">{label}</span>
        <span className="nums text-slate-500">
          {used.toLocaleString()} / {limit === null ? '∞' : limit.toLocaleString()}
        </span>
      </div>
      <div className={cn('mt-1.5 w-full overflow-hidden rounded-full bg-slate-200', compact ? 'h-1.5' : 'h-2')}>
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-slate-200/80', className)} />;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-primary-600', className)} />;
}

export function PageLoader() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

export function EmptyState({ icon, title, description, action, className }: {
  icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode; className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">{icon ?? <Inbox className="h-7 w-7" />}</div>
      <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={<AlertTriangle className="h-7 w-7 text-rose-500" />}
      title="Something went wrong"
      description={message ?? 'We could not load this data. Please try again.'}
      action={onRetry && <Button variant="outline" icon={<RefreshCw className="h-4 w-4" />} onClick={onRetry}>Try again</Button>}
    />
  );
}

export function Banner({ tone = 'indigo', title, children, action, onClose, icon }: {
  tone?: 'indigo' | 'red' | 'amber' | 'green' | 'blue'; title?: ReactNode; children?: ReactNode; action?: ReactNode; onClose?: () => void; icon?: ReactNode;
}) {
  const styles = {
    indigo: 'bg-primary-50 border-primary-200 text-primary-900',
    red: 'bg-rose-50 border-rose-200 text-rose-900',
    amber: 'bg-amber-50 border-amber-200 text-amber-900',
    green: 'bg-green-50 border-green-200 text-green-900',
    blue: 'bg-sky-50 border-sky-200 text-sky-900',
  };
  return (
    <div className={cn('flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center', styles[tone])}>
      {icon && <span className="shrink-0">{icon}</span>}
      <div className="flex-1 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="opacity-90">{children}</div>}
      </div>
      {action}
      {onClose && (
        <button onClick={onClose} className="self-start opacity-60 hover:opacity-100" aria-label="Dismiss">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const avatarColors = ['bg-primary-600', 'bg-teal-600', 'bg-orange-600', 'bg-violet-600', 'bg-sky-600', 'bg-rose-600', 'bg-green-600'];
export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const c = avatarColors[(name.charCodeAt(0) || 0) % avatarColors.length];
  const s = size === 'sm' ? 'h-7 w-7 text-[11px]' : size === 'lg' ? 'h-14 w-14 text-lg' : 'h-9 w-9 text-xs';
  return <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white', c, s)}>{initials(name || '?') || '?'}</span>;
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: {
  tabs: { value: T; label: ReactNode; count?: number }[]; value: T; onChange: (v: T) => void; className?: string;
}) {
  return (
    <div className={cn('scrollbar-thin -mb-px flex gap-1 overflow-x-auto border-b border-slate-200', className)} role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            'flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition',
            value === t.value ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-500 hover:text-slate-800',
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className={cn('rounded-full px-1.5 text-[11px] font-semibold', value === t.value ? 'bg-primary-100 text-primary-700' : 'bg-slate-100 text-slate-600')}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center">
      {steps.map((s, i) => (
        <li key={s} className={cn('flex items-center', i < steps.length - 1 && 'flex-1')}>
          <div className="flex flex-col items-center gap-1.5">
            <span
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold',
                i < current ? 'border-primary-600 bg-primary-600 text-white' : i === current ? 'border-primary-600 bg-white text-primary-700' : 'border-slate-300 bg-white text-slate-400',
              )}
            >
              {i < current ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={cn('hidden text-xs font-medium sm:block', i <= current ? 'text-slate-900' : 'text-slate-400')}>{s}</span>
          </div>
          {i < steps.length - 1 && <span className={cn('mx-2 mb-5 h-0.5 flex-1 rounded sm:mb-6', i < current ? 'bg-primary-600' : 'bg-slate-200')} />}
        </li>
      ))}
    </ol>
  );
}

export function KeyValue({ items, cols = 2 }: { items: { label: string; value: ReactNode }[]; cols?: number }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-4', cols === 3 ? 'sm:grid-cols-3' : cols === 1 ? '' : 'sm:grid-cols-2')}>
      {items.map((it) => (
        <div key={it.label}>
          <dt className="text-xs font-medium text-slate-500">{it.label}</dt>
          <dd className="mt-0.5 text-sm text-slate-900">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
