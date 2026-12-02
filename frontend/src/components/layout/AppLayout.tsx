import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bell, CreditCard, FileText, GitCompareArrows, History, LayoutDashboard, MailWarning, Megaphone, Package, Settings, Store, TrendingUp,
} from 'lucide-react';
import { Shell } from './Shell';
import { usePlatform } from '@/context/PlatformContext';
import Maintenance from '@/pages/Maintenance';

const ANNOUNCE_KEY = 'pw_announcement_dismissed';
import { alertsApi, billingApi, productsApi, type AlertRow } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Banner, Button, UsageMeter } from '@/components/ui';
import { authApi } from '@/lib/api';
import { date } from '@/lib/utils';
import type { Subscription } from '@/types';

export default function AppLayout() {
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [usage, setUsage] = useState<{ products: number; productLimit: number | null; urls: number; urlLimit: number | null; plan: string } | null>(null);
  const [sub, setSub] = useState<Subscription | null>(null);
  const { status: platform } = usePlatform();
  const [dismissed, setDismissed] = useState<string | null>(() => {
    try { return sessionStorage.getItem(ANNOUNCE_KEY); } catch { return null; }
  });

  const refresh = () => {
    alertsApi.list().then(setAlerts);
    productsApi.usage().then(setUsage);
    billingApi.subscription().then((r) => setSub(r.subscription));
  };
  useEffect(() => {
    refresh();
    const t = setInterval(() => alertsApi.list().then(setAlerts), 60_000);
    const onChange = () => refresh();
    window.addEventListener('pw:data-changed', onChange);
    return () => {
      clearInterval(t);
      window.removeEventListener('pw:data-changed', onChange);
    };
  }, []);

  const unread = alerts.filter((a) => !a.isRead).length;

  if (platform.maintenanceMode) return <Maintenance />;

  const showAnnouncement = !!platform.announcement.trim() && dismissed !== platform.announcement;
  const banners = (
    <>
      {showAnnouncement && (
        <Banner
          tone="blue"
          icon={<Megaphone className="h-5 w-5" />}
          onClose={() => {
            setDismissed(platform.announcement);
            try { sessionStorage.setItem(ANNOUNCE_KEY, platform.announcement); } catch { /* ignore */ }
          }}
        >
          <span className="whitespace-pre-line">{platform.announcement}</span>
        </Banner>
      )}
      {user && !user.emailVerified && (
        <Banner
          tone="amber"
          icon={<MailWarning className="h-5 w-5" />}
          title="Please verify your email address"
          action={<Button size="sm" variant="outline" onClick={async () => { await authApi.resendVerification(); toast.success('Verification email sent', `Check ${user.email}`); }}>Resend email</Button>}
        >
          Price monitoring starts once your email is verified.
        </Banner>
      )}
      {sub?.status === 'PAST_DUE' && (
        <Banner tone="red" title="Your last payment failed" action={<Button size="sm" variant="danger" to="/app/billing">Update payment</Button>}>
          Monitoring will pause after the grace period if payment is not completed.
        </Banner>
      )}
      {sub?.cancelAtPeriodEnd && (
        <Banner tone="amber" title="Subscription scheduled to cancel" action={<Button size="sm" variant="outline" to="/app/billing">Manage</Button>}>
          Your plan ends on {date(sub.currentPeriodEnd)}. Monitoring will pause after that date.
        </Banner>
      )}
    </>
  );

  return (
    <Shell
      variant="customer"
      searchPlaceholder="Search products or SKU…"
      onSearch={(q) => nav(`/app/products?q=${encodeURIComponent(q)}`)}
      nav={[
        { to: '/app/dashboard', label: 'Dashboard', icon: <LayoutDashboard /> },
        { to: '/app/products', label: 'Products', icon: <Package /> },
        { to: '/app/competitors', label: 'Competitors', icon: <Store /> },
        { to: '/app/comparison', label: 'Comparison', icon: <GitCompareArrows /> },
        { to: '/app/price-history', label: 'Price History', icon: <History /> },
        { to: '/app/alerts', label: 'Alerts', icon: <Bell />, badge: unread },
        { to: '/app/reports', label: 'Reports', icon: <FileText /> },
        ...(platform.flags.analytics ? [{ to: '/app/analytics', label: 'Analytics', icon: <TrendingUp /> }] : []),
        { to: '/app/billing', label: 'Billing', icon: <CreditCard /> },
        { to: '/app/settings', label: 'Settings', icon: <Settings /> },
      ]}
      sidebarFooter={(collapsed) =>
        usage && !collapsed ? (
          <div className="space-y-3 rounded-xl bg-slate-50 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">{usage.plan} plan</span>
              <Link to="/app/billing/plans" className="text-xs font-semibold text-primary-600 hover:underline">Upgrade</Link>
            </div>
            <UsageMeter used={usage.products} limit={usage.productLimit} label="Products" compact />
            <UsageMeter used={usage.urls} limit={usage.urlLimit} label="Competitor URLs" compact />
          </div>
        ) : (
          <div className="flex justify-center text-slate-400"><BarChart3 className="h-5 w-5" /></div>
        )
      }
      banners={banners}
      notifications={{
        items: alerts.slice(0, 8),
        unread,
        onOpenAll: () => nav('/app/alerts'),
        onMarkAll: async () => {
          await alertsApi.markAllRead();
          setAlerts((a) => a.map((x) => ({ ...x, isRead: true })));
        },
        onItem: async (a) => {
          await alertsApi.markRead(a.id);
          setAlerts((all) => all.map((x) => (x.id === a.id ? { ...x, isRead: true } : x)));
          nav(`/app/products/${a.productId}`);
        },
      }}
    />
  );
}

/** Call after any mutation that changes usage/alerts so the shell refreshes. */
export const notifyDataChanged = () => window.dispatchEvent(new Event('pw:data-changed'));
