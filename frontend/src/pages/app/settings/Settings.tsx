import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Bell, Building2, Code2, KeyRound, Laptop, Mail, Monitor, Smartphone, Trash2, User, UserPlus, Users } from 'lucide-react';
import {
  Avatar, Badge, Button, Card, Checkbox, ConfirmDialog, Field, FileDrop, Input, Modal, PageHeader, PasswordInput, Select, Skeleton, StatusPill, Switch,
} from '@/components/ui';
import { ApiError, accountApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, date, isEmail, timeAgo } from '@/lib/utils';
import { useAuth, usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { PasswordStrength, passwordRules } from '@/pages/auth/Register';
import { usePlatform } from '@/context/PlatformContext';
import ApiKeys from './ApiKeys';
import type { Member, WorkspaceRole } from '@/types';

type TabKey = 'profile' | 'security' | 'email' | 'notifications' | 'workspace' | 'team' | 'api';
const tabs: { key: TabKey; label: string; icon: ReactNode; owner?: boolean; flag?: 'team' | 'apiAccess' }[] = [
  { key: 'profile', label: 'Profile', icon: <User className="h-4 w-4" /> },
  { key: 'security', label: 'Security', icon: <KeyRound className="h-4 w-4" /> },
  { key: 'email', label: 'Email preferences', icon: <Mail className="h-4 w-4" /> },
  { key: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { key: 'workspace', label: 'Workspace', icon: <Building2 className="h-4 w-4" />, owner: true },
  { key: 'team', label: 'Team', icon: <Users className="h-4 w-4" />, owner: true, flag: 'team' },
  { key: 'api', label: 'API keys', icon: <Code2 className="h-4 w-4" />, owner: true, flag: 'apiAccess' },
];

export default function Settings() {
  const { tab = 'profile' } = useParams();
  const nav = useNavigate();
  const { canManageTeam } = usePermissions();
  const { status, ready } = usePlatform();
  const visible = tabs.filter((t) => (!t.owner || canManageTeam) && (!t.flag || status.flags[t.flag]));
  const current = visible.find((t) => t.key === tab);
  useDocumentTitle(`Settings · ${current?.label ?? ''}`);
  if (!current && !ready) return null; // wait for feature flags before deciding the tab is hidden
  if (!current) return <Navigate to="/app/settings/profile" replace />;

  return (
    <>
      <PageHeader title="Settings" subtitle="Manage your account and workspace." />
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="scrollbar-thin flex gap-1 overflow-x-auto lg:flex-col" aria-label="Settings sections">
          {visible.map((t) => (
            <button
              key={t.key}
              onClick={() => nav(`/app/settings/${t.key}`)}
              className={cn('flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition', t.key === tab ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:bg-slate-100')}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0 space-y-6">
          {tab === 'profile' && <Profile />}
          {tab === 'security' && <Security />}
          {tab === 'email' && <EmailPrefs />}
          {tab === 'notifications' && <Notifications />}
          {tab === 'workspace' && <Workspace />}
          {tab === 'team' && <Team />}
          {tab === 'api' && <ApiKeys />}
        </div>
      </div>
    </>
  );
}

function SaveBar({ onSave, saving, dirty = true }: { onSave: () => void; saving: boolean; dirty?: boolean }) {
  return (
    <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
      <Button loading={saving} disabled={!dirty} onClick={onSave}>Save changes</Button>
    </div>
  );
}

function useSaver(section: string) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const save = async (data: unknown, after?: () => void) => {
    setSaving(true);
    await accountApi.save(section, data);
    setSaving(false);
    after?.();
    toast.success('Changes saved');
  };
  return { saving, save };
}

/* ---------------- Profile ---------------- */
function Profile() {
  const { user, update } = useAuth();
  const { saving, save } = useSaver('profile');
  const [f, setF] = useState({ name: user?.name ?? '', email: user?.email ?? '', phone: '', timezone: 'Asia/Karachi', language: 'en' });
  const [avatar, setAvatar] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = () => {
    const er: Record<string, string> = {};
    if (f.name.trim().length < 2) er.name = 'Enter your name.';
    if (!isEmail(f.email)) er.email = 'Enter a valid email.';
    setErrors(er);
    if (Object.keys(er).length) return;
    save(f, () => update({ name: f.name, email: f.email, emailVerified: f.email === user?.email ? user.emailVerified : false }));
  };

  return (
    <Card title="Profile" subtitle="Your personal details">
      <div className="mb-6 flex items-center gap-4">
        {avatar ? <img src={avatar} alt="" className="h-14 w-14 rounded-full object-cover" /> : <Avatar name={f.name} size="lg" />}
        <div className="flex-1"><FileDrop accept="image/png,image/jpeg" maxMb={2} hint="PNG or JPG, up to 2 MB" onFile={(file) => { const r = new FileReader(); r.onload = () => setAvatar(String(r.result)); r.readAsDataURL(file); }} /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required error={errors.name}><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} invalid={!!errors.name} /></Field>
        <Field label="Email" required error={errors.email} hint={f.email !== user?.email ? 'You will need to verify the new address' : undefined}><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} invalid={!!errors.email} /></Field>
        <Field label="Phone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+92 300 0000000" /></Field>
        <Field label="Time zone"><Select value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })} options={['Asia/Karachi', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'UTC'].map((t) => ({ value: t, label: t }))} /></Field>
        <Field label="Language"><Select value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })} options={[{ value: 'en', label: 'English' }]} /></Field>
      </div>
      <SaveBar onSave={submit} saving={saving} />
    </Card>
  );
}

/* ---------------- Security ---------------- */
function Security() {
  const toast = useToast();
  const sessions = useApi(() => accountApi.sessions());
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [revoke, setRevoke] = useState(false);

  const change = async () => {
    const er: Record<string, string> = {};
    if (!pw.current) er.current = 'Enter your current password.';
    if (!passwordRules(pw.next).every((r) => r.ok)) er.next = 'Password does not meet the requirements.';
    if (pw.next !== pw.confirm) er.confirm = 'Passwords do not match.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    try {
      await accountApi.changePassword(pw.current, pw.next);
      toast.success('Password changed. Other devices were signed out.');
      setPw({ current: '', next: '', confirm: '' });
    } catch (e) {
      setErrors({ current: e instanceof ApiError ? e.message : 'Could not change password' });
    } finally {
      setSaving(false);
    }
  };

  const icon = (d: string) => (/iphone|android/i.test(d) ? <Smartphone className="h-5 w-5" /> : /mac|windows/i.test(d) ? <Laptop className="h-5 w-5" /> : <Monitor className="h-5 w-5" />);

  return (
    <>
      <Card title="Change password" subtitle="Hint for the demo: current password “wrong” fails">
        <div className="grid max-w-md gap-4">
          <Field label="Current password" required error={errors.current}><PasswordInput value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} invalid={!!errors.current} autoComplete="current-password" /></Field>
          <Field label="New password" required error={errors.next}><PasswordInput value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} invalid={!!errors.next} autoComplete="new-password" /></Field>
          {pw.next && <PasswordStrength password={pw.next} />}
          <Field label="Confirm new password" required error={errors.confirm}><PasswordInput value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} invalid={!!errors.confirm} autoComplete="new-password" /></Field>
        </div>
        <SaveBar onSave={change} saving={saving} />
      </Card>
      <Card title="Active sessions" subtitle="Devices signed in to your account" action={<Button size="sm" variant="outline" disabled={(sessions.data?.length ?? 0) < 2} onClick={() => setRevoke(true)}>Sign out other sessions</Button>} padded={false}>
        {sessions.loading ? <div className="p-4"><Skeleton className="h-24" /></div> : (
          <ul className="divide-y divide-slate-100">
            {sessions.data?.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-5 py-3.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600">{icon(s.device)}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">{s.device} {s.current && <Badge tone="green" className="ml-1">This device</Badge>}</p>
                  <p className="text-xs text-slate-500">{s.location} · {s.ip} · active {timeAgo(s.lastActive)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <ConfirmDialog
        open={revoke}
        danger={false}
        onClose={() => setRevoke(false)}
        title="Sign out other sessions?"
        message="All devices except this one will be signed out."
        confirmLabel="Sign out others"
        onConfirm={async () => {
          await accountApi.revokeOtherSessions();
          setRevoke(false);
          toast.success('Other sessions signed out');
          sessions.reload();
        }}
      />
    </>
  );
}

/* ---------------- Email preferences ---------------- */
function EmailPrefs() {
  const { saving, save } = useSaver('email');
  const [p, setP] = useState({ alerts: true, digest: true, reports: true, billing: true, product: false, marketing: false });
  const items: { key: keyof typeof p; label: string; description: string; locked?: boolean }[] = [
    { key: 'alerts', label: 'Price alerts', description: 'Emails for alerts you enabled in alert settings' },
    { key: 'digest', label: 'Daily digest', description: 'A summary of yesterday’s price changes' },
    { key: 'reports', label: 'Scheduled reports', description: 'Reports sent on your schedules' },
    { key: 'billing', label: 'Billing & account', description: 'Invoices, payment failures and security notices', locked: true },
    { key: 'product', label: 'Product updates', description: 'New features and improvements' },
    { key: 'marketing', label: 'Tips & offers', description: 'Occasional pricing tips and promotions' },
  ];
  return (
    <Card title="Email preferences" subtitle="Choose which emails you receive">
      <div className="divide-y divide-slate-100">
        {items.map((i) => (
          <div key={i.key} className="py-3.5 first:pt-0">
            <Switch checked={p[i.key]} disabled={i.locked} onChange={(v) => setP({ ...p, [i.key]: v })} label={i.label} description={i.locked ? `${i.description} (required)` : i.description} />
          </div>
        ))}
      </div>
      <SaveBar onSave={() => save(p)} saving={saving} />
    </Card>
  );
}

/* ---------------- Notifications ---------------- */
function Notifications() {
  const { saving, save } = useSaver('notifications');
  const [p, setP] = useState({ bell: true, sound: false, desktop: false, quietFrom: '22:00', quietTo: '07:00', quiet: true });
  return (
    <Card title="In-app notifications" subtitle="How alerts appear while you use the app">
      <div className="space-y-4">
        <Switch checked={p.bell} onChange={(v) => setP({ ...p, bell: v })} label="Notification bell" description="Show unread alerts in the top bar" />
        <Switch checked={p.sound} onChange={(v) => setP({ ...p, sound: v })} label="Play a sound" description="When a new alert arrives" />
        <Switch
          checked={p.desktop}
          onChange={async (v) => {
            if (v && 'Notification' in window && Notification.permission !== 'granted') await Notification.requestPermission();
            setP({ ...p, desktop: v });
          }}
          label="Desktop notifications"
          description="Browser notifications when the tab is in the background"
        />
        <div className="rounded-lg border border-slate-200 p-4">
          <Switch checked={p.quiet} onChange={(v) => setP({ ...p, quiet: v })} label="Quiet hours" description="Pause sounds and desktop notifications" />
          {p.quiet && (
            <div className="mt-3 grid max-w-xs grid-cols-2 gap-3">
              <Field label="From"><Input type="time" value={p.quietFrom} onChange={(e) => setP({ ...p, quietFrom: e.target.value })} /></Field>
              <Field label="To"><Input type="time" value={p.quietTo} onChange={(e) => setP({ ...p, quietTo: e.target.value })} /></Field>
            </div>
          )}
        </div>
      </div>
      <SaveBar onSave={() => save(p)} saving={saving} />
    </Card>
  );
}

/* ---------------- Workspace ---------------- */
function Workspace() {
  const { user, update, logout } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const { saving, save } = useSaver('workspace');
  const [w, setW] = useState({ name: user?.organization ?? '', website: 'https://www.mystore.com', currency: 'USD', timezone: 'Asia/Karachi' });
  const [del, setDel] = useState(false);
  const [ack, setAck] = useState(false);
  return (
    <>
      <Card title="Workspace" subtitle="Settings shared by everyone in your team">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company name" required><Input value={w.name} onChange={(e) => setW({ ...w, name: e.target.value })} /></Field>
          <Field label="Store website"><Input value={w.website} onChange={(e) => setW({ ...w, website: e.target.value })} /></Field>
          <Field label="Default currency" hint="Used for your products and reports"><Select value={w.currency} onChange={(e) => setW({ ...w, currency: e.target.value })} options={['USD', 'EUR', 'GBP', 'PKR', 'AED', 'CAD', 'AUD'].map((c) => ({ value: c, label: c }))} /></Field>
          <Field label="Workspace time zone" hint="Used for digests and scheduled reports"><Select value={w.timezone} onChange={(e) => setW({ ...w, timezone: e.target.value })} options={['Asia/Karachi', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'UTC'].map((t) => ({ value: t, label: t }))} /></Field>
        </div>
        <SaveBar onSave={() => save(w, () => update({ organization: w.name }))} saving={saving} />
      </Card>
      <div className="rounded-xl border border-rose-200 bg-white p-5">
        <h3 className="font-semibold text-rose-700">Danger zone</h3>
        <p className="mt-1 text-sm text-slate-600">Deleting the workspace cancels your subscription, stops all monitoring and permanently removes products, competitors, price history and reports after 30 days.</p>
        <div className="mt-4"><Checkbox checked={ack} onChange={(e) => setAck(e.target.checked)} label="I understand this cannot be undone" /></div>
        <Button className="mt-4" variant="danger" icon={<Trash2 className="h-4 w-4" />} disabled={!ack} onClick={() => setDel(true)}>Delete workspace</Button>
      </div>
      <ConfirmDialog
        open={del}
        onClose={() => setDel(false)}
        title="Delete workspace?"
        message={<>This deletes <b>{w.name}</b> for every member.</>}
        typeToConfirm={w.name}
        confirmLabel="Delete workspace"
        onConfirm={() => {
          toast.success('Workspace scheduled for deletion');
          logout();
          nav('/');
        }}
      />
    </>
  );
}

/* ---------------- Team ---------------- */
const roleOptions: { value: WorkspaceRole; label: string }[] = [
  { value: 'OWNER', label: 'Owner' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'VIEWER', label: 'Viewer' },
];

function Team() {
  const toast = useToast();
  const { user } = useAuth();
  const { data, loading, reload } = useApi(() => accountApi.members());
  const [invite, setInvite] = useState(false);
  const [remove, setRemove] = useState<Member | null>(null);
  const owners = (data ?? []).filter((m) => m.role === 'OWNER').length;

  const changeRole = async (m: Member, role: WorkspaceRole) => {
    if (m.role === 'OWNER' && role !== 'OWNER' && owners <= 1) return toast.error('A workspace needs at least one owner.');
    await accountApi.updateMember(m.id, role);
    toast.success('Role updated');
    reload();
  };

  return (
    <>
      <Card title="Team members" subtitle="Owners manage billing and team. Managers edit data. Viewers can only look." action={<Button size="sm" icon={<UserPlus className="h-4 w-4" />} onClick={() => setInvite(true)}>Invite member</Button>} padded={false}>
        {loading ? <div className="p-4"><Skeleton className="h-32" /></div> : (
          <ul className="divide-y divide-slate-100">
            {data?.map((m) => {
              const isMe = m.email === user?.email || (m.role === 'OWNER' && m.name === user?.name);
              return (
                <li key={m.id} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar name={m.name || m.email} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{m.name || m.email} {isMe && <span className="text-xs text-slate-400">(you)</span>}</p>
                      <p className="truncate text-xs text-slate-500">{m.email} · {m.status === 'INVITED' ? `invited ${date(m.joinedAt)}` : `joined ${date(m.joinedAt)}`}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {m.status === 'INVITED' && <StatusPill status="INVITED" />}
                    {m.status === 'INVITED' && <Button size="xs" variant="ghost" onClick={() => toast.success(`Invitation re-sent to ${m.email}`)}>Resend</Button>}
                    <Select className="w-32" value={m.role} disabled={isMe} onChange={(e) => changeRole(m, e.target.value as WorkspaceRole)} options={roleOptions} aria-label="Role" />
                    <Button size="xs" variant="ghost" aria-label="Remove member" disabled={isMe} onClick={() => setRemove(m)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <InviteModal open={invite} onClose={() => setInvite(false)} onDone={reload} />
      <ConfirmDialog
        open={!!remove}
        onClose={() => setRemove(null)}
        title="Remove member?"
        message={<><b>{remove?.name || remove?.email}</b> will lose access to this workspace immediately.</>}
        confirmLabel="Remove"
        onConfirm={async () => {
          if (remove?.role === 'OWNER' && owners <= 1) { toast.error('A workspace needs at least one owner.'); return setRemove(null); }
          await accountApi.removeMember(remove!.id);
          setRemove(null);
          toast.success('Member removed');
          reload();
        }}
      />
    </>
  );
}

function InviteModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<WorkspaceRole>('MANAGER');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setEmail(''); setErr(''); setRole('MANAGER'); } }, [open]);
  const submit = async () => {
    if (!isEmail(email)) return setErr('Enter a valid email address.');
    setBusy(true);
    try {
      await accountApi.invite(email.trim().toLowerCase(), role);
      toast.success(`Invitation sent to ${email}`);
      onDone();
      onClose();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not send invitation');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Invite a team member" description="They will get an email with a link to join. Invitations expire after 7 days." footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>Send invitation</Button></>}>
      <div className="space-y-4">
        <Field label="Email" required error={err}><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!err} autoFocus placeholder="colleague@company.com" /></Field>
        <Field label="Role"><Select value={role} onChange={(e) => setRole(e.target.value as WorkspaceRole)} options={roleOptions} /></Field>
        <ul className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <li><b>Owner</b> — everything, including billing and team</li>
          <li><b>Manager</b> — add and edit products, competitors, alerts and reports</li>
          <li><b>Viewer</b> — read-only access</li>
        </ul>
      </div>
    </Modal>
  );
}
