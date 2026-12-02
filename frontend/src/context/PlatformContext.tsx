import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { platformApi } from '@/lib/api';
import type { PlatformStatus } from '@/types';

const DEFAULTS: PlatformStatus = { maintenanceMode: false, announcement: '', flags: { team: true, analytics: true, apiAccess: false, shopify: false } };

interface Ctx {
  status: PlatformStatus;
  ready: boolean;
}
const PlatformCtx = createContext<Ctx>({ status: DEFAULTS, ready: false });

/** Loads the public platform status (maintenance, announcement, feature flags) and refreshes it when admins change settings. */
export function PlatformProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<PlatformStatus>(DEFAULTS);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => platformApi.status().then((s) => { setStatus(s); setReady(true); });
    load();
    const t = setInterval(load, 5 * 60_000);
    window.addEventListener('pw:platform-changed', load);
    return () => {
      clearInterval(t);
      window.removeEventListener('pw:platform-changed', load);
    };
  }, []);
  return <PlatformCtx.Provider value={{ status, ready }}>{children}</PlatformCtx.Provider>;
}

export const usePlatform = () => useContext(PlatformCtx);
export const notifyPlatformChanged = () => window.dispatchEvent(new Event('pw:platform-changed'));

type Flag = keyof PlatformStatus['flags'];

/** Route guard: sends the user to the dashboard when a feature is switched off platform-wide. */
export function RequireFeature({ flag, children }: { flag: Flag; children: ReactNode }) {
  const { status, ready } = usePlatform();
  if (!ready) return null;
  if (!status.flags[flag]) return <Navigate to="/app/dashboard" replace />;
  return <>{children}</>;
}
