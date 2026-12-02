import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import { Button, DataTable, FilterSelect, PageHeader, StatusPill, UsageMeter, type Column } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { date, downloadCsv, money } from '@/lib/utils';
import type { Organization } from '@/types';

export default function Organizations() {
  useDocumentTitle('Organizations');
  const nav = useNavigate();
  const { data, loading, error, refetch } = useApi(() => adminApi.organizations());
  const [plan, setPlan] = useState('');
  const [status, setStatus] = useState('');
  const plans = [...new Set((data ?? []).map((o) => o.plan))];
  const rows = (data ?? []).filter((o) => (!plan || o.plan === plan) && (!status || o.status === status));

  const cols: Column<Organization>[] = [
    { key: 'name', header: 'Organization', sortValue: (o) => o.name, cell: (o) => <div><p className="font-semibold text-slate-900">{o.name}</p><p className="text-xs text-slate-500">{o.owner} · {o.ownerEmail}</p></div> },
    { key: 'plan', header: 'Plan', sortValue: (o) => o.plan, cell: (o) => o.plan },
    { key: 'usage', header: 'Product usage', sortValue: (o) => o.products / o.productLimit, cell: (o) => <div className="w-36"><UsageMeter compact label="" used={o.products} limit={o.productLimit} /></div> },
    { key: 'urls', header: 'URLs', sortValue: (o) => o.urls, cell: (o) => <span className="nums">{o.urls.toLocaleString()}</span> },
    { key: 'members', header: 'Members', sortValue: (o) => o.members, cell: (o) => <span className="nums">{o.members}</span> },
    { key: 'mrr', header: 'MRR', sortValue: (o) => o.mrr, cell: (o) => <span className="nums font-semibold">{money(o.mrr)}</span> },
    { key: 'status', header: 'Status', cell: (o) => <StatusPill status={o.status} /> },
    { key: 'created', header: 'Created', sortValue: (o) => o.createdAt, cell: (o) => <span className="text-xs text-slate-500">{date(o.createdAt)}</span> },
  ];

  return (
    <>
      <PageHeader
        title="Organizations"
        subtitle="Customer workspaces and their usage."
        actions={<Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => downloadCsv('organizations.csv', [['Name', 'Owner', 'Plan', 'Products', 'URLs', 'MRR', 'Status'], ...rows.map((o) => [o.name, o.ownerEmail, o.plan, o.products, o.urls, o.mrr, o.status])])}>Export</Button>}
      />
      <DataTable
        rows={data ? rows : null}
        loading={loading}
        error={error}
        onRetry={refetch}
        columns={cols}
        rowKey={(o) => o.id}
        searchable={(o) => o.name + o.owner + o.ownerEmail}
        onRowClick={(o) => nav(`/admin/organizations/${o.id}`)}
        defaultSort={{ key: 'mrr', dir: 'desc' }}
        filters={
          <>
            <FilterSelect label="Plan" value={plan} onChange={setPlan} options={[{ value: '', label: 'All plans' }, ...plans.map((p) => ({ value: p, label: p }))]} />
            <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: '', label: 'All statuses' }, { value: 'ACTIVE', label: 'Active' }, { value: 'TRIALING', label: 'Trialing' }, { value: 'SUSPENDED', label: 'Suspended' }]} />
          </>
        }
      />
    </>
  );
}
