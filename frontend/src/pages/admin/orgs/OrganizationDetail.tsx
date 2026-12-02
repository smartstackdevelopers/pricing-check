import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Ban, CheckCircle2, Pause, Play, Save } from 'lucide-react';
import { usePermissions } from '@/context/AuthContext';
import { Avatar, Banner, Button, Card, ConfirmDialog, DataTable, ErrorState, Field, Input, KeyValue, PageHeader, PageLoader, StatCard, StatusPill, Tabs, Textarea } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { date, dateTime, money, timeAgo } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import { roleBadge } from '../users/Users';

type Tab = 'overview' | 'members' | 'products' | 'billing' | 'activity' | 'notes';

export default function OrganizationDetail() {
  const { id = '' } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => adminApi.organization(id), [id]);
  const [tab, setTab] = useState<Tab>('overview');
  const [notes, setNotes] = useState('');
  const [limit, setLimit] = useState('');
  const [suspend, setSuspend] = useState(false);
  const [pause, setPause] = useState(false);
  const { isSuperAdmin } = usePermissions();
  const [saving, setSaving] = useState(false);
  useDocumentTitle(data?.org.name ?? 'Organization');
  useEffect(() => {
    if (data) {
      setNotes(data.org.notes ?? '');
      setLimit(String(data.org.productLimit));
    }
  }, [data]);
  if (loading) return <PageLoader />;
  if (error || !data) return <Card><ErrorState message={error ?? 'Not found'} /></Card>;
  const o = data.org;

  const saveOverride = async () => {
    const n = Number(limit);
    if (!Number.isInteger(n) || n < 1) return toast.error('Enter a whole number above 0.');
    setSaving(true);
    await adminApi.updateOrganization(o.id, { productLimit: n, notes });
    setSaving(false);
    toast.success('Organization updated');
    reload();
  };

  return (
    <>
      <PageHeader
        title={o.name}
        breadcrumbs={[{ label: 'Organizations', to: '/admin/organizations' }, { label: o.name }]}
        subtitle={<span className="flex items-center gap-2">{o.plan} plan · <StatusPill status={o.status} /></span>}
        actions={isSuperAdmin && (
          <>
            {o.monitoringPaused ? (
              <Button variant="outline" icon={<Play className="h-4 w-4" />} onClick={async () => { await adminApi.updateOrganization(o.id, { monitoringPaused: false }); toast.success('Monitoring resumed', 'Checks restart on the normal schedule.'); reload(); }}>Resume monitoring</Button>
            ) : (
              <Button variant="outline" icon={<Pause className="h-4 w-4" />} disabled={o.status === 'SUSPENDED'} onClick={() => setPause(true)}>Pause all monitoring</Button>
            )}
            {o.status === 'SUSPENDED' ? (
              <Button variant="success" icon={<CheckCircle2 className="h-4 w-4" />} onClick={async () => { await adminApi.updateOrganization(o.id, { status: 'ACTIVE' }); toast.success('Organization reactivated'); reload(); }}>Reactivate</Button>
            ) : (
              <Button variant="danger" icon={<Ban className="h-4 w-4" />} onClick={() => setSuspend(true)}>Suspend organization</Button>
            )}
          </>
        )}
      />
      {o.monitoringPaused && (
        <div className="mb-6"><Banner tone="amber" title="Monitoring is paused by staff">No competitor URLs of this organization are being checked. The customer still has access to their dashboard and history.</Banner></div>
      )}
      {!isSuperAdmin && <p className="mb-4 text-xs text-slate-500">Read-only view — changes to organizations need a Super Admin.</p>}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Products" value={`${o.products} / ${o.productLimit}`} color="indigo" />
        <StatCard label="Competitor URLs" value={o.urls.toLocaleString()} color="teal" />
        <StatCard label="Members" value={o.members} color="blue" />
        <StatCard label="MRR" value={money(o.mrr)} color="green" />
      </div>
      <div className="card">
        <div className="px-4 pt-1">
          <Tabs<Tab> value={tab} onChange={setTab} tabs={[
            { value: 'overview', label: 'Overview' },
            { value: 'members', label: 'Members', count: data.members.length },
            { value: 'products', label: 'Products' },
            { value: 'billing', label: 'Billing', count: data.payments.length },
            { value: 'activity', label: 'Activity' },
            { value: 'notes', label: 'Notes & overrides' },
          ]} />
        </div>
        <div className="p-5">
          {tab === 'overview' && (
            <KeyValue cols={3} items={[
              { label: 'Owner', value: <>{o.owner}<br /><span className="text-xs text-slate-500">{o.ownerEmail}</span></> },
              { label: 'Plan', value: o.plan },
              { label: 'Created', value: date(o.createdAt) },
              { label: 'Subscription', value: data.subscription ? <StatusPill status={data.subscription.status} /> : '—' },
              { label: 'Billing cycle', value: data.subscription?.cycle ?? '—' },
              { label: 'Renews', value: data.subscription ? date(data.subscription.periodEnd) : '—' },
              { label: 'Organization ID', value: <span className="font-mono text-xs">{o.id}</span> },
            ]} />
          )}
          {tab === 'members' && (
            <ul className="divide-y divide-slate-100">
              {data.members.length === 0 && <p className="text-sm text-slate-500">No member records.</p>}
              {data.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between py-3">
                  <Link to={`/admin/users/${m.id}`} className="flex items-center gap-3"><Avatar name={m.name} size="sm" /><div><p className="font-medium text-slate-900 hover:text-primary-700">{m.name}</p><p className="text-xs text-slate-500">{m.email}</p></div></Link>
                  <div className="flex items-center gap-2">{roleBadge(m.role)}<StatusPill status={m.status} /><span className="hidden text-xs text-slate-500 sm:inline">{m.lastLogin ? timeAgo(m.lastLogin) : 'never'}</span></div>
                </li>
              ))}
            </ul>
          )}
          {tab === 'products' && (
            <DataTable rows={data.products} rowKey={(p) => p.id} dense pageSize={8} columns={[
              { key: 'n', header: 'Product', cell: (p) => <span className="font-medium">{p.name}</span> },
              { key: 'sku', header: 'SKU', cell: (p) => <span className="font-mono text-xs">{p.sku}</span> },
              { key: 'price', header: 'Price', cell: (p) => <span className="nums">{money(p.sellingPrice)}</span> },
              { key: 'c', header: 'Competitors', cell: (p) => p.competitorCount },
              { key: 's', header: 'Status', cell: (p) => <StatusPill status={p.status} /> },
            ]} />
          )}
          {tab === 'billing' && (
            <DataTable rows={data.payments} rowKey={(p) => p.id} dense pageSize={8} columns={[
              { key: 'i', header: 'Invoice', cell: (p) => <span className="font-mono text-xs">{p.invoiceNumber}</span> },
              { key: 'd', header: 'Date', cell: (p) => date(p.date) },
              { key: 'a', header: 'Amount', cell: (p) => <span className="nums font-semibold">{money(p.amount)}</span> },
              { key: 's', header: 'Status', cell: (p) => <StatusPill status={p.status} /> },
            ]} empty={<p className="p-6 text-center text-sm text-slate-500">No payments.</p>} />
          )}
          {tab === 'activity' && (
            <ul className="divide-y divide-slate-100">
              {data.logs.length === 0 && <p className="text-sm text-slate-500">No activity.</p>}
              {data.logs.map((l) => (
                <li key={l.id} className="flex justify-between gap-3 py-3 text-sm"><div><p className="font-mono text-xs font-semibold">{l.action}</p><p className="text-xs text-slate-500">{l.actor} · {l.entity}</p></div><span className="text-xs text-slate-500">{dateTime(l.createdAt)}</span></li>
              ))}
            </ul>
          )}
          {tab === 'notes' && (
            <div className="max-w-xl space-y-4">
              <Field label="Product limit override" hint="Overrides the plan limit for this organization only"><Input type="number" min={1} value={limit} disabled={!isSuperAdmin} onChange={(e) => setLimit(e.target.value)} /></Field>
              <Field label="Internal notes" hint="Only visible to staff"><Textarea rows={5} value={notes} disabled={!isSuperAdmin} onChange={(e) => setNotes(e.target.value)} /></Field>
              {isSuperAdmin && <Button icon={<Save className="h-4 w-4" />} loading={saving} onClick={saveOverride}>Save</Button>}
            </div>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={suspend}
        onClose={() => setSuspend(false)}
        title={`Suspend ${o.name}?`}
        message="All members lose access and monitoring stops until the organization is reactivated."
        typeToConfirm={o.name}
        confirmLabel="Suspend"
        onConfirm={async () => {
          await adminApi.updateOrganization(o.id, { status: 'SUSPENDED' });
          setSuspend(false);
          toast.success('Organization suspended');
          reload();
        }}
      />
      <ConfirmDialog
        open={pause}
        onClose={() => setPause(false)}
        title={`Pause all monitoring for ${o.name}?`}
        message={<>All <b>{o.urls.toLocaleString()}</b> competitor URLs stop being checked until you resume. Use this when a customer’s URLs are overloading a site or causing many failures. Members keep access to their data.</>}
        confirmLabel="Pause monitoring"
        onConfirm={async () => {
          await adminApi.updateOrganization(o.id, { monitoringPaused: true });
          setPause(false);
          toast.success('Monitoring paused', 'This is recorded in the activity log.');
          reload();
        }}
      />
    </>
  );
}
