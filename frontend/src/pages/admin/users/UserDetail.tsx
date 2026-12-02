import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Ban, CheckCircle2, KeyRound, LogOut, Mail, ShieldOff, Trash2, UserCog } from 'lucide-react';
import { Avatar, Badge, Button, Card, ConfirmDialog, ErrorState, KeyValue, PageHeader, PageLoader, StatusPill } from '@/components/ui';
import { adminApi, ApiError } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { date, dateTime, timeAgo } from '@/lib/utils';
import { usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { roleBadge } from './Users';

export default function UserDetail() {
  const { id = '' } = useParams();
  const toast = useToast();
  const { isSuperAdmin } = usePermissions();
  const { data, loading, error, reload } = useApi(() => adminApi.user(id), [id]);
  const nav = useNavigate();
  const [confirm, setConfirm] = useState<'suspend' | 'impersonate' | 'logout' | 'delete' | 'mfa' | null>(null);
  useDocumentTitle(data?.user.name ?? 'User');
  if (loading) return <PageLoader />;
  if (error || !data) return <Card><ErrorState message={error ?? 'User not found'} /></Card>;
  const u = data.user;

  const act = async (a: string, msg: string) => {
    await adminApi.simpleAction(a, u.id);
    toast.success(msg);
  };

  return (
    <>
      <PageHeader
        title={u.name}
        breadcrumbs={[{ label: 'Users', to: '/admin/users' }, { label: u.name }]}
        actions={
          <>
            <Button variant="outline" icon={<KeyRound className="h-4 w-4" />} onClick={() => act('reset', 'Password reset email sent')}>Reset password</Button>
            {!u.verified && <Button variant="outline" icon={<Mail className="h-4 w-4" />} onClick={() => act('verify', 'Verification email sent')}>Resend verification</Button>}
            {isSuperAdmin && u.role === 'CUSTOMER' && <Button variant="outline" icon={<UserCog className="h-4 w-4" />} onClick={() => setConfirm('impersonate')}>Impersonate</Button>}
            {u.role !== 'CUSTOMER' && <Button variant="outline" icon={<ShieldOff className="h-4 w-4" />} onClick={() => setConfirm('mfa')}>Reset 2FA</Button>}
            {isSuperAdmin && u.role !== 'SUPER_ADMIN' && <Button variant="outline" className="text-rose-600" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirm('delete')}>Delete (GDPR)</Button>}
            {u.status === 'SUSPENDED' ? (
              <Button variant="success" icon={<CheckCircle2 className="h-4 w-4" />} onClick={async () => { await adminApi.setUserStatus(u.id, 'ACTIVE'); toast.success('User reactivated'); reload(); }}>Reactivate</Button>
            ) : (
              <Button variant="danger" icon={<Ban className="h-4 w-4" />} disabled={u.role === 'SUPER_ADMIN'} onClick={() => setConfirm('suspend')}>Suspend</Button>
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <div className="flex flex-col items-center text-center">
            <Avatar name={u.name} size="lg" />
            <p className="mt-3 text-lg font-bold text-slate-900">{u.name}</p>
            <p className="text-sm text-slate-500">{u.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">{roleBadge(u.role)}<StatusPill status={u.status} />{u.verified ? <Badge tone="green">Verified</Badge> : <Badge tone="amber">Unverified</Badge>}</div>
          </div>
          <div className="mt-6 border-t border-slate-100 pt-5">
            <KeyValue cols={1} items={[
              { label: 'Organization', value: u.organization === '—' ? 'Staff' : <Link className="link" to="/admin/organizations">{u.organization}</Link> },
              { label: 'Joined', value: date(u.createdAt) },
              { label: 'Last login', value: u.lastLogin ? dateTime(u.lastLogin) : 'Never' },
              { label: 'User ID', value: <span className="font-mono text-xs">{u.id}</span> },
            ]} />
          </div>
        </Card>
        <div className="space-y-6 lg:col-span-2">
          <Card title="Active sessions" action={<Button size="sm" variant="outline" icon={<LogOut className="h-4 w-4" />} onClick={() => setConfirm('logout')}>Sign out everywhere</Button>} padded={false}>
            <ul className="divide-y divide-slate-100">
              {data.sessions.map((s) => (
                <li key={s.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div><p className="font-medium text-slate-900">{s.device}</p><p className="text-xs text-slate-500">{s.location} · {s.ip}</p></div>
                  <span className="text-xs text-slate-500">{timeAgo(s.lastActive)}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Recent activity" action={<Link to="/admin/activity-logs" className="link text-sm">All logs</Link>} padded={false}>
            {data.logs.length === 0 ? <p className="p-5 text-sm text-slate-500">No recent activity.</p> : (
              <ul className="divide-y divide-slate-100">
                {data.logs.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div><p className="font-mono text-xs font-semibold text-slate-800">{l.action}</p><p className="text-xs text-slate-500">{l.entity} · {l.ip}</p></div>
                    <span className="shrink-0 text-xs text-slate-500">{dateTime(l.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
      <ConfirmDialog
        open={!!confirm}
        danger={confirm !== 'impersonate'}
        onClose={() => setConfirm(null)}
        title={confirm === 'suspend' ? `Suspend ${u.name}?` : confirm === 'logout' ? 'Sign out all sessions?' : confirm === 'delete' ? `Permanently delete ${u.name}?` : confirm === 'mfa' ? 'Reset two-factor authentication?' : `Impersonate ${u.name}?`}
        message={
          confirm === 'suspend' ? 'They are signed out everywhere and cannot sign in until reactivated.'
            : confirm === 'logout' ? 'All refresh tokens for this user are revoked.'
              : confirm === 'delete' ? (
                <>GDPR erasure: the account, profile, sessions and personal data are deleted and <b>cannot be recovered</b>. Invoices keep an anonymised reference for tax records. {u.role === 'CUSTOMER' && 'If they own a workspace, transfer ownership first or the workspace will be scheduled for deletion.'}</>
              )
                : confirm === 'mfa' ? 'Their authenticator app and recovery codes stop working. They will set up 2FA again at their next login. Only do this after verifying their identity.'
                  : 'You will see the app as this user in read-only mode for 30 minutes. This is recorded in the activity log.'
        }
        typeToConfirm={confirm === 'delete' ? u.email : undefined}
        confirmLabel={confirm === 'suspend' ? 'Suspend' : confirm === 'logout' ? 'Sign out everywhere' : confirm === 'delete' ? 'Delete permanently' : confirm === 'mfa' ? 'Reset 2FA' : 'Start session'}
        onConfirm={async () => {
          if (confirm === 'suspend') { await adminApi.setUserStatus(u.id, 'SUSPENDED'); toast.success('User suspended'); reload(); }
          else if (confirm === 'delete') {
            try {
              await adminApi.deleteUser(u.id);
              toast.success('User deleted', 'Personal data erased. The action is recorded in the activity log.');
              nav('/admin/users', { replace: true });
            } catch (e) {
              toast.error('Could not delete user', e instanceof ApiError ? e.message : undefined);
            }
          }
          else if (confirm === 'mfa') {
            try { const l = JSON.parse(localStorage.getItem('pw_mfa_enrolled') ?? '[]') as string[]; localStorage.setItem('pw_mfa_enrolled', JSON.stringify(l.filter((x) => x !== u.email.toLowerCase()))); } catch { /* demo storage */ }
            await act('reset-mfa', '2FA reset — they will set it up again at next login');
          }
          else if (confirm === 'logout') await act('logout', 'All sessions revoked');
          else await act('impersonate', 'Impersonation session logged (read-only)');
          setConfirm(null);
        }}
      />
    </>
  );
}
