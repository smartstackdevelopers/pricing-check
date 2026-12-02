import { useState } from 'react';
import { Download } from 'lucide-react';
import { Badge, Button, DataTable, Drawer, FilterSelect, Input, KeyValue, PageHeader, type Column } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { dateTime, downloadCsv } from '@/lib/utils';
import type { ActivityLog } from '@/types';

export default function ActivityLogs() {
  useDocumentTitle('Activity logs');
  const { data, loading, error, refetch } = useApi(() => adminApi.logs());
  const [actorType, setActorType] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [detail, setDetail] = useState<ActivityLog | null>(null);
  const all = data ?? [];
  const actions = [...new Set(all.map((l) => l.action.split('.')[0]!))].sort();
  const rows = all.filter((l) =>
    (!actorType || l.actorType === actorType) &&
    (!action || l.action.startsWith(action + '.')) &&
    (!from || l.createdAt >= from) &&
    (!to || l.createdAt <= to + 'T23:59:59'));

  const cols: Column<ActivityLog>[] = [
    { key: 'at', header: 'Time', sortValue: (l) => l.createdAt, cell: (l) => <span className="whitespace-nowrap text-xs text-slate-500">{dateTime(l.createdAt)}</span> },
    { key: 'actor', header: 'Actor', sortValue: (l) => l.actor, cell: (l) => <div className="flex items-center gap-2"><span className="font-medium text-slate-900">{l.actor}</span><Badge tone={l.actorType === 'STAFF' ? 'orange' : l.actorType === 'SYSTEM' ? 'gray' : 'blue'}>{l.actorType}</Badge></div> },
    { key: 'action', header: 'Action', sortValue: (l) => l.action, cell: (l) => <span className="font-mono text-xs font-semibold text-slate-800">{l.action}</span> },
    { key: 'entity', header: 'Entity', cell: (l) => <span className="text-xs">{l.entity} <span className="font-mono text-slate-400">{l.entityId}</span></span> },
    { key: 'org', header: 'Organization', cell: (l) => <span className="text-xs">{l.organization}</span> },
    { key: 'ip', header: 'IP', cell: (l) => <span className="font-mono text-xs text-slate-500">{l.ip}</span> },
  ];

  return (
    <>
      <PageHeader
        title="Activity logs"
        subtitle="Audit trail of user, staff and system actions. Logs are append-only."
        actions={<Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => downloadCsv('activity-logs.csv', [['Time', 'Actor', 'Type', 'Action', 'Entity', 'Organization', 'IP'], ...rows.map((l) => [l.createdAt, l.actor, l.actorType, l.action, `${l.entity}:${l.entityId}`, l.organization, l.ip])])}>Export</Button>}
      />
      <DataTable
        rows={data ? rows : null}
        loading={loading}
        error={error}
        onRetry={refetch}
        columns={cols}
        rowKey={(l) => l.id}
        searchable={(l) => l.actor + l.action + l.organization + l.entityId}
        onRowClick={setDetail}
        defaultSort={{ key: 'at', dir: 'desc' }}
        pageSize={15}
        filters={
          <>
            <FilterSelect label="Actor type" value={actorType} onChange={setActorType} options={[{ value: '', label: 'All actors' }, { value: 'USER', label: 'Users' }, { value: 'STAFF', label: 'Staff' }, { value: 'SYSTEM', label: 'System' }]} />
            <FilterSelect label="Action" value={action} onChange={setAction} options={[{ value: '', label: 'All actions' }, ...actions.map((a) => ({ value: a, label: a }))]} />
            <Input type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-36" />
            <Input type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} className="w-36" />
          </>
        }
      />
      <Drawer open={!!detail} onClose={() => setDetail(null)} title={detail?.action ?? ''} description={detail && dateTime(detail.createdAt)}>
        {detail && (
          <div className="space-y-5">
            <KeyValue items={[
              { label: 'Actor', value: `${detail.actor} (${detail.actorType})` },
              { label: 'Organization', value: detail.organization },
              { label: 'Entity', value: detail.entity },
              { label: 'Entity ID', value: <span className="font-mono text-xs">{detail.entityId}</span> },
              { label: 'IP address', value: <span className="font-mono text-xs">{detail.ip}</span> },
              { label: 'Log ID', value: <span className="font-mono text-xs">{detail.id}</span> },
            ]} />
            <div><p className="label">Metadata</p><pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 font-mono text-xs text-slate-100">{JSON.stringify(detail.metadata, null, 2)}</pre></div>
          </div>
        )}
      </Drawer>
    </>
  );
}
