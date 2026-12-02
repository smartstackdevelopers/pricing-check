import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, ChevronsLeft, ChevronsRight, LogOut, Menu as MenuIcon, Search, Settings, User, X } from 'lucide-react';
import { cn, timeAgo } from '@/lib/utils';
import { useClickOutside } from '@/lib/hooks';
import { useAuth } from '@/context/AuthContext';
import { Logo } from '@/components/Logo';
import { Avatar, Badge } from '@/components/ui';
import type { AlertRow } from '@/lib/api';

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: number;
  end?: boolean;
}

interface ShellProps {
  nav: NavItem[];
  variant: 'customer' | 'admin';
  sidebarFooter?: (collapsed: boolean) => ReactNode;
  banners?: ReactNode;
  notifications?: { items: AlertRow[]; unread: number; onOpenAll: () => void; onMarkAll: () => void; onItem: (a: AlertRow) => void };
  searchPlaceholder: string;
  onSearch?: (q: string) => void;
  topRight?: ReactNode;
}

export function Shell({ nav, variant, sidebarFooter, banners, notifications, searchPlaceholder, onSearch, topRight }: ShellProps) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(`pw_sidebar_${variant}`) === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setMobileOpen(false), [location.pathname]);
  useEffect(() => {
    try {
      localStorage.setItem(`pw_sidebar_${variant}`, collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed, variant]);

  const admin = variant === 'admin';

  const sidebar = (isMobile: boolean) => {
    const c = collapsed && !isMobile;
    return (
      <div className={cn('flex h-full flex-col', admin ? 'bg-navy text-slate-300' : 'border-r border-slate-200 bg-white')}>
        <div className={cn('flex h-16 shrink-0 items-center px-4', c ? 'justify-center' : 'justify-between')}>
          <Logo to={admin ? '/admin/overview' : '/app/dashboard'} dark={admin} collapsed={c} />
          {admin && !c && <Badge tone="orange" className="!bg-orange-500/15 !text-orange-300 !ring-orange-500/30">STAFF</Badge>}
          {isMobile && (
            <button onClick={() => setMobileOpen(false)} className="rounded-lg p-1 hover:bg-white/10" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        <nav className="scrollbar-thin flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              title={c ? n.label : undefined}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
                  c && 'justify-center px-2',
                  admin
                    ? isActive
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    : isActive
                      ? 'bg-primary-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )
              }
            >
              <span className="shrink-0 [&>svg]:h-[18px] [&>svg]:w-[18px]">{n.icon}</span>
              {!c && <span className="flex-1 truncate">{n.label}</span>}
              {!c && n.badge ? <span className="rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white">{n.badge}</span> : null}
            </NavLink>
          ))}
        </nav>
        {sidebarFooter && <div className={cn('border-t p-3', admin ? 'border-white/10' : 'border-slate-100')}>{sidebarFooter(c)}</div>}
        {!isMobile && (
          <button
            onClick={() => setCollapsed((v) => !v)}
            className={cn('flex items-center gap-2 border-t px-4 py-3 text-xs font-medium', admin ? 'border-white/10 text-slate-400 hover:text-white' : 'border-slate-100 text-slate-500 hover:text-slate-900', c && 'justify-center')}
          >
            {c ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen">
      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden transition-all lg:block', collapsed ? 'w-[72px]' : 'w-64')}>{sidebar(false)}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 animate-fade-in shadow-2xl">{sidebar(true)}</div>
        </div>
      )}
      <div className={cn('transition-all', collapsed ? 'lg:pl-[72px]' : 'lg:pl-64')}>
        <TopBar
          onMenu={() => setMobileOpen(true)}
          admin={admin}
          notifications={notifications}
          searchPlaceholder={searchPlaceholder}
          onSearch={onSearch}
          topRight={topRight}
        />
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
          {banners && <div className="mb-5 space-y-3">{banners}</div>}
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function TopBar({ onMenu, admin, notifications, searchPlaceholder, onSearch, topRight }: {
  onMenu: () => void; admin: boolean; notifications?: ShellProps['notifications']; searchPlaceholder: string; onSearch?: (q: string) => void; topRight?: ReactNode;
}) {
  const [q, setQ] = useState('');
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
      <button onClick={onMenu} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
        <MenuIcon className="h-5 w-5" />
      </button>
      <form
        className="relative hidden max-w-md flex-1 sm:block"
        onSubmit={(e) => {
          e.preventDefault();
          onSearch?.(q);
        }}
      >
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={searchPlaceholder}
          className="h-10 w-full rounded-lg border border-transparent bg-slate-100 pl-9 pr-16 text-sm placeholder:text-slate-400 focus:border-primary-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-100"
          aria-label="Global search"
        />
        <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 text-[10px] font-semibold text-slate-400 md:block">Enter</kbd>
      </form>
      <div className="ml-auto flex items-center gap-2">
        {topRight}
        {notifications && <NotificationBell {...notifications} />}
        <UserMenu admin={admin} />
      </div>
    </header>
  );
}

function NotificationBell({ items, unread, onOpenAll, onMarkAll, onItem }: NonNullable<ShellProps['notifications']>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));
  const dot: Record<string, string> = {
    PRICE_INCREASE: 'bg-rose-500', PRICE_DECREASE: 'bg-green-500', OUT_OF_STOCK: 'bg-amber-500', BACK_IN_STOCK: 'bg-teal-500',
    BELOW_TARGET: 'bg-violet-500', MONITORING_FAILURE: 'bg-slate-600',
  };
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label={`Notifications (${unread} unread)`}>
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] animate-fade-in rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="font-semibold text-slate-900">Notifications</p>
            <button className="text-xs font-semibold text-primary-600 hover:underline" onClick={onMarkAll}>Mark all read</button>
          </div>
          <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-500">You are all caught up 🎉</li>}
            {items.map((a) => (
              <li key={a.id}>
                <button
                  onClick={() => {
                    setOpen(false);
                    onItem(a);
                  }}
                  className={cn('flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50', !a.isRead && 'bg-primary-50/40')}
                >
                  <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', dot[a.type])} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-slate-800">{a.message}</span>
                    <span className="text-xs text-slate-500">{timeAgo(a.createdAt)}</span>
                  </span>
                  {!a.isRead && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary-600" />}
                </button>
              </li>
            ))}
          </ul>
          <button
            onClick={() => {
              setOpen(false);
              onOpenAll();
            }}
            className="w-full border-t border-slate-100 py-2.5 text-center text-sm font-semibold text-primary-600 hover:bg-slate-50"
          >
            View all notifications
          </button>
        </div>
      )}
    </div>
  );
}

function UserMenu({ admin }: { admin: boolean }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));
  if (!user) return null;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-slate-100" aria-label="Account menu">
        <Avatar name={user.name} size="sm" />
        <span className="hidden text-left md:block">
          <span className="block text-sm font-semibold leading-tight text-slate-900">{user.name}</span>
          <span className="block text-[11px] leading-tight text-slate-500">{admin ? user.role.replace('_', ' ').toLowerCase() : user.organization}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-slate-400 md:block" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-60 animate-fade-in rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
          <div className="border-b border-slate-100 px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          {!admin && (
            <>
              <MenuLink to="/app/settings/profile" icon={<User className="h-4 w-4" />} label="Profile" onClick={() => setOpen(false)} />
              <MenuLink to="/app/settings/workspace" icon={<Settings className="h-4 w-4" />} label="Workspace settings" onClick={() => setOpen(false)} />
            </>
          )}
          {admin && <MenuLink to="/admin/settings" icon={<Settings className="h-4 w-4" />} label="Platform settings" onClick={() => setOpen(false)} />}
          <button
            onClick={() => {
              logout();
              nav('/login');
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

function MenuLink({ to, icon, label, onClick }: { to: string; icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <Link to={to} onClick={onClick} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
      {icon}
      {label}
    </Link>
  );
}
