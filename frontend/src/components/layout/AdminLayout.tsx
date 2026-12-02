import { useNavigate } from 'react-router-dom';
import {
  Activity, AlertOctagon, Building2, CreditCard, Gauge, Layers, LayoutDashboard, LifeBuoy, ListChecks, Receipt, ScrollText, Settings2, Users,
} from 'lucide-react';
import { Shell } from './Shell';
import { useAuth } from '@/context/AuthContext';
import { Banner, Button } from '@/components/ui';
import { usePlatform } from '@/context/PlatformContext';
import * as db from '@/mock/seed';

export default function AdminLayout() {
  const nav = useNavigate();
  const { user } = useAuth();
  const superAdmin = user?.role === 'SUPER_ADMIN';
  const { status: platform } = usePlatform();
  const openTickets = db.tickets.filter((t) => t.status === 'OPEN').length;
  return (
    <Shell
      variant="admin"
      searchPlaceholder="Search users, organizations, invoices…"
      onSearch={(q) => nav(`/admin/users?q=${encodeURIComponent(q)}`)}
      banners={
        platform.maintenanceMode ? (
          <Banner tone="amber" title="Maintenance mode is ON" action={superAdmin && <Button size="sm" variant="outline" to="/admin/settings">Platform config</Button>}>
            Customers see a maintenance page and monitoring is paused.
          </Banner>
        ) : undefined
      }
      nav={[
        { to: '/admin/overview', label: 'Overview', icon: <LayoutDashboard /> },
        { to: '/admin/users', label: 'Users', icon: <Users /> },
        { to: '/admin/organizations', label: 'Organizations', icon: <Building2 /> },
        { to: '/admin/subscriptions', label: 'Subscriptions', icon: <Layers /> },
        ...(superAdmin ? [{ to: '/admin/plans', label: 'Pricing Plans', icon: <CreditCard /> }] : []),
        { to: '/admin/payments', label: 'Payments', icon: <Receipt /> },
        { to: '/admin/monitoring', label: 'Monitoring Stats', icon: <Gauge /> },
        { to: '/admin/jobs', label: 'Job Monitor', icon: <ListChecks /> },
        { to: '/admin/failed-urls', label: 'Failed URLs', icon: <AlertOctagon /> },
        { to: '/admin/activity-logs', label: 'Activity Logs', icon: <ScrollText /> },
        { to: '/admin/support', label: 'Support', icon: <LifeBuoy />, badge: openTickets },
        ...(superAdmin ? [{ to: '/admin/settings', label: 'Platform Config', icon: <Settings2 /> }] : []),
      ]}
      sidebarFooter={(c) =>
        c ? (
          <div className="flex justify-center text-green-400"><Activity className="h-5 w-5" /></div>
        ) : (
          <div className="rounded-xl bg-white/5 p-3 text-xs">
            <p className="flex items-center gap-2 font-semibold text-white"><span className="h-2 w-2 rounded-full bg-green-400" /> All systems operational</p>
            <p className="mt-1 text-slate-400">API, workers and queues healthy</p>
          </div>
        )
      }
    />
  );
}
