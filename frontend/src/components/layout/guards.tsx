import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button, EmptyState, PageLoader } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { billingApi, hasAccess } from '@/lib/api';
import type { PlatformRole, WorkspaceRole } from '@/types';

/** Frontend guards are for UX only — the backend enforces the same rules. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <>{children}</>;
}

export function RequireRole({ roles, children }: { roles: PlatformRole[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/403" replace />;
  return <>{children}</>;
}

export function RequireWorkspaceRole({ roles, children }: { roles: WorkspaceRole[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.workspaceRole)) return <Navigate to="/403" replace />;
  return <>{children}</>;
}

/**
 * Locks the customer app when the workspace has no active plan or trial (spec §4 route guards).
 * Owners go to /app/billing/plans; other members see a notice to contact the owner.
 * Billing and settings routes stay outside this guard so the workspace can always pay or log out.
 */
export function RequireSubscription({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [state, setState] = useState<'loading' | 'ok' | 'locked'>('loading');

  useEffect(() => {
    let live = true;
    billingApi.subscription().then(
      (r) => live && setState(hasAccess(r.subscription) ? 'ok' : 'locked'),
      () => live && setState('ok'), // never lock people out because the check itself failed
    );
    return () => { live = false; };
  }, []);

  if (state === 'loading') return <PageLoader />;
  if (state === 'ok') return <>{children}</>;
  if (user?.workspaceRole === 'OWNER') return <Navigate to="/app/billing/plans" replace />;
  return (
    <EmptyState
      icon={<Lock className="h-6 w-6" />}
      title="This workspace’s subscription has ended"
      description="Your data is safe, but the dashboard is locked until the workspace owner chooses a plan. Please ask the owner to renew."
      action={<Button variant="outline" to="/app/settings/profile">Go to my settings</Button>}
    />
  );
}

export function RequireOnboarded({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user && user.role === 'CUSTOMER' && !user.onboarded) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user) return <Navigate to={user.role === 'CUSTOMER' ? '/app/dashboard' : '/admin/overview'} replace />;
  return <>{children}</>;
}
