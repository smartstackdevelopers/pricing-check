import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Ban, CheckCircle2, Eye, KeyRound, Mail, UserPlus } from 'lucide-react';
import { Avatar, Badge, Button, ConfirmDialog, DataTable, Drawer, Field, FilterSelect, Input, Menu, PageHeader, RadioCards, StatusPill, type Column } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { date, isEmail, timeAgo } from '@/lib/utils';
import { usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { AdminUser } from '@/types';

export const roleBadge = (r: AdminUser['role']) => (r === 'SUPER_ADMIN' ? <Badge tone="orange">Super admin</Badge> : r === 'SUPPORT_ADMIN' ? <Badge tone="purple">Support</Badge> : <Badge>Customer</Badge>);

export default function Users() {
  useDocumentTitle('Users');
  const nav = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const { isSuperAdmin } = usePermissions();
  const { data, loading, error, refetch, reload } = useApi(() => adminApi.users());
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [suspend, setSuspend] = useState<AdminUser | null>(null);
  const [staff, setStaff] = useState(false);
  const q = (params.get('q') ?? '').toLowerCase();

  const rows = (data ?? []).filter((u) => (!role || u.role === role) && (!status || u.status === status) && (!q || (u.name + u.email + u.organization).toLowerCase().includes(q)));

  const action = async (u: AdminUser, a: string) => {
    await adminApi.simpleAction(a, u.id);
    toast.success(a === 'reset' ? `Password reset email sent to ${u.email}` : `Verification email re-sent to ${u.email}`);
  };

  const cols: Column<AdminUser>[] = [
    { key: 'name', header: 'User', sortValue: (u) => u.name, cell: (u) => <div className="flex items-center gap-3"><Avatar name={u.name} size="sm" /><div><p className="font-semibold text-slate-900">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></div></div> },
    { key: 'org', header: 'Organization', sortValue: (u) => u.organization, cell: (u) => u.organization },
    { key: 'role', header: 'Role', cell: (u) => roleBadge(u.role) },
    { key: 'verified', header: 'Email', cell: (u) => (u.verified ? <Badge tone="green">Verified</Badge> : <Badge tone="amber">Unverified</Badge>) },
    { key: 'status', header: 'Status', cell: (u) => <StatusPill status={u.status} /> },
    { key: 'login', header: 'Last login', sortValue: (u) => u.lastLogin, cell: (u) => <span className="text-xs text-slate-500">{u.lastLogin ? timeAgo(u.lastLogin) : 'Never'}</span> },
    { key: 'created', header: 'Joined', sortValue: (u) => u.createdAt, cell: (u) => <span className="text-xs text-slate-500">{date(u.createdAt)}</span> },
    {
      key: 'a', header: '', cell: (u) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Menu items={[
            { label: 'View details', icon: <Eye className="h-4 w-4" />, onClick: () => nav(`/admin/users/${u.id}`) },
            { label: 'Send password reset', icon: <KeyRound className="h-4 w-4" />, onClick: () => action(u, 'reset') },
            !u.verified && { label: 'Resend verification', icon: <Mail className="h-4 w-4" />, onClick: () => action(u, 'verify') },
            'divider',
            u.status === 'SUSPENDED'
              ? { label: 'Reactivate', icon: <CheckCircle2 className="h-4 w-4" />, onClick: async () => { await adminApi.setUserStatus(u.id, 'ACTIVE'); toast.success('User reactivated'); reload(); } }
              : { label: 'Suspend', icon: <Ban className="h-4 w-4" />, danger: true, disabled: u.role === 'SUPER_ADMIN', onClick: () => setSuspend(u) },
          ]} />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Users" subtitle={`${data?.length ?? '…'} accounts across all organizations`} actions={isSuperAdmin && <Button icon={<UserPlus className="h-4 w-4" />} onClick={() => setStaff(true)}>Add staff user</Button>} />
      <DataTable
        rows={data ? rows : null}
        loading={loading}
        error={error}
        onRetry={refetch}
        columns={cols}
        rowKey={(u) => u.id}
        searchable={(u) => u.name + u.email + u.organization}
        onRowClick={(u) => nav(`/admin/users/${u.id}`)}
        defaultSort={{ key: 'created', dir: 'desc' }}
        filters={
          <>
            <FilterSelect label="Role" value={role} onChange={setRole} options={[{ value: '', label: 'All roles' }, { value: 'CUSTOMER', label: 'Customers' }, { value: 'SUPPORT_ADMIN', label: 'Support' }, { value: 'SUPER_ADMIN', label: 'Super admins' }]} />
            <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: '', label: 'All statuses' }, { value: 'ACTIVE', label: 'Active' }, { value: 'SUSPENDED', label: 'Suspended' }, { value: 'PENDING', label: 'Pending' }]} />
          </>
        }
      />
      <ConfirmDialog
        open={!!suspend}
        onClose={() => setSuspend(null)}
        title={`Suspend ${suspend?.name}?`}
        message="They are signed out everywhere and cannot sign in until reactivated. Monitoring for their organization keeps running."
        confirmLabel="Suspend user"
        onConfirm={async () => {
          await adminApi.setUserStatus(suspend!.id, 'SUSPENDED');
          setSuspend(null);
          toast.success('User suspended');
          reload();
        }}
      />
      <StaffDrawer open={staff} onClose={() => setStaff(false)} onDone={reload} />
    </>
  );
}

function StaffDrawer({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<{ name: string; email: string; role: 'SUPPORT_ADMIN' | 'SUPER_ADMIN' }>({ name: '', email: '', role: 'SUPPORT_ADMIN' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const er: Record<string, string> = {};
    if (f.name.trim().length < 2) er.name = 'Enter a name.';
    if (!isEmail(f.email)) er.email = 'Enter a valid email.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    await adminApi.createStaff(f);
    setBusy(false);
    toast.success(`Invitation sent to ${f.email}`);
    setF({ name: '', email: '', role: 'SUPPORT_ADMIN' });
    onDone();
    onClose();
  };
  return (
    <Drawer open={open} onClose={onClose} title="Add staff user" description="They receive an email to set a password. Two-factor authentication is required for staff." footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>Send invitation</Button></>}>
      <div className="space-y-4">
        <Field label="Full name" required error={errors.name}><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} invalid={!!errors.name} /></Field>
        <Field label="Work email" required error={errors.email}><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} invalid={!!errors.email} /></Field>
        <Field label="Role">
          <RadioCards value={f.role} onChange={(v) => setF({ ...f, role: v })} options={[{ value: 'SUPPORT_ADMIN', label: 'Support admin', description: 'Users, orgs, tickets, read-only billing' }, { value: 'SUPER_ADMIN', label: 'Super admin', description: 'Full access including plans and platform config' }]} />
        </Field>
      </div>
    </Drawer>
  );
}
