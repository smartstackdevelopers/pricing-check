import { createContext, useContext, useState, type ReactNode } from 'react';
import type { SessionUser } from '@/types';
import { authApi } from '@/lib/api';

export type LoginResult = { status: 'ok'; user: SessionUser } | { status: 'mfa' };
export interface PendingMfa {
  user: SessionUser;
  enrolled: boolean;
}

interface AuthCtx {
  user: SessionUser | null;
  /** Staff accounts get `{ status: 'mfa' }` and must finish with `completeMfa` on /login/verify. */
  login: (email: string, password: string) => Promise<LoginResult>;
  pendingMfa: () => PendingMfa | null;
  completeMfa: (code: string, kind: 'totp' | 'recovery') => Promise<SessionUser>;
  cancelMfa: () => void;
  register: (input: { name: string; email: string; company: string; password: string }) => Promise<void>;
  logout: () => void;
  update: (patch: Partial<SessionUser>) => void;
}

const Ctx = createContext<AuthCtx | null>(null);
const KEY = 'pw_session';

function read(): SessionUser | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

// Pending second factor lives only for this tab (real API: short-lived "mfa_token" from POST /auth/login).
const MFA_KEY = 'pw_mfa_pending';
const ENROLLED_KEY = 'pw_mfa_enrolled';

function enrolledEmails(): string[] {
  try {
    return JSON.parse(localStorage.getItem(ENROLLED_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

function write(u: SessionUser | null) {
  try {
    if (u) localStorage.setItem(KEY, JSON.stringify(u));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable – session lives in memory only */
  }
}

/**
 * Demo auth: any email with a 6+ char password logs in.
 * Emails containing "admin" get the Super Admin role, "support" gets Support Admin.
 * Real implementation: access token in memory + httpOnly refresh cookie (see spec §10).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(read);

  const set = (u: SessionUser | null) => {
    setUser(u);
    write(u);
  };

  const value: AuthCtx = {
    user,
    async login(email, password) {
      await authApi.login(email, password);
      const e = email.toLowerCase();
      const role = e.includes('admin') ? 'SUPER_ADMIN' : e.includes('support') ? 'SUPPORT_ADMIN' : 'CUSTOMER';
      const u: SessionUser = {
        id: 'usr_me',
        name: role === 'CUSTOMER' ? 'Ali Khan' : role === 'SUPER_ADMIN' ? 'Super Admin' : 'Nadia Support',
        email,
        role,
        workspaceRole: e.includes('viewer') ? 'VIEWER' : e.includes('manager') ? 'MANAGER' : 'OWNER',
        organization: 'My Store Inc.',
        emailVerified: true,
        onboarded: true,
      };
      if (role !== 'CUSTOMER') {
        const pending: PendingMfa = { user: u, enrolled: enrolledEmails().includes(email.toLowerCase()) };
        try { sessionStorage.setItem(MFA_KEY, JSON.stringify(pending)); } catch { /* ignore */ }
        return { status: 'mfa' };
      }
      set(u);
      return { status: 'ok', user: u };
    },
    pendingMfa() {
      try {
        const raw = sessionStorage.getItem(MFA_KEY);
        return raw ? (JSON.parse(raw) as PendingMfa) : null;
      } catch {
        return null;
      }
    },
    async completeMfa(code, kind) {
      const pending = value.pendingMfa();
      if (!pending) throw new Error('No sign-in in progress');
      await authApi.verifyMfa(code, kind);
      try {
        const list = enrolledEmails();
        const em = pending.user.email.toLowerCase();
        if (!list.includes(em)) localStorage.setItem(ENROLLED_KEY, JSON.stringify([...list, em]));
        sessionStorage.removeItem(MFA_KEY);
      } catch { /* ignore */ }
      set(pending.user);
      return pending.user;
    },
    cancelMfa() {
      try { sessionStorage.removeItem(MFA_KEY); } catch { /* ignore */ }
    },
    async register(input) {
      await authApi.register(input);
      set({
        id: 'usr_me', name: input.name, email: input.email, role: 'CUSTOMER', workspaceRole: 'OWNER',
        organization: input.company, emailVerified: false, onboarded: false,
      });
    },
    logout() {
      set(null);
    },
    update(patch) {
      if (user) set({ ...user, ...patch });
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used inside AuthProvider');
  return c;
}

/** Workspace permission helpers (mirror of the backend RolesGuard). */
export function usePermissions() {
  const { user } = useAuth();
  const r = user?.workspaceRole;
  return {
    canEdit: r === 'OWNER' || r === 'MANAGER',
    canManageBilling: r === 'OWNER',
    canManageTeam: r === 'OWNER',
    isSuperAdmin: user?.role === 'SUPER_ADMIN',
    isStaff: user?.role === 'SUPER_ADMIN' || user?.role === 'SUPPORT_ADMIN',
  };
}
