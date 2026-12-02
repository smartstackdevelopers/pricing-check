import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, DataTable, FilterSelect, PageHeader, StatusPill, Tabs, type Column } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { timeAgo } from '@/lib/utils';
import type { Ticket } from '@/types';

type Tab = 'ALL' | Ticket['status'];

export default function Support() {
  useDocumentTitle('Support');
  const nav = useNavigate();
  const { data, loading, error, refetch } = useApi(() => adminApi.tickets());
  const [tab, setTab] = useState<Tab>('OPEN');
  const [priority, setPriority] = useState('');
  const [topic, setTopic] = useState('');
  const all = data ?? [];
  const rows = all.filter((t) => (tab === 'ALL' || t.status === tab) && (!priority || t.priority === priority) && (!topic || t.topic === topic));
  const count = (s: Ticket['status']) => all.filter((t) => t.status === s).length;

  const cols: Column<Ticket>[] = [
    { key: 'id', header: 'Ticket', sortValue: (t) => t.id, cell: (t) => <span className="font-mono text-xs font-semibold text-slate-600">{t.id}</span> },
    { key: 'subject', header: 'Subject', sortValue: (t) => t.subject, cell: (t) => <div className="max-w-[320px]"><p className="truncate font-semibold text-slate-900">{t.subject}</p><p className="truncate text-xs text-slate-500">{t.name} · {t.organization ?? t.email}</p></div> },
    { key: 'topic', header: 'Topic', cell: (t) => <Badge>{t.topic}</Badge> },
    { key: 'priority', header: 'Priority', sortValue: (t) => ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].indexOf(t.priority), cell: (t) => <StatusPill status={t.priority} /> },
    { key: 'assignee', header: 'Assignee', cell: (t) => <span className="text-xs">{t.assignee ?? <span className="text-slate-400">Unassigned</span>}</span> },
    { key: 'msgs', header: 'Replies', cell: (t) => <span className="nums text-xs">{t.messages.length}</span> },
    { key: 'updated', header: 'Updated', sortValue: (t) => t.updatedAt, cell: (t) => <span className="text-xs text-slate-500">{timeAgo(t.updatedAt)}</span> },
    { key: 'status', header: 'Status', cell: (t) => <StatusPill status={t.status} /> },
  ];

  return (
    <>
      <PageHeader title="Support" subtitle="Tickets from the contact form and in-app help." />
      <Tabs<Tab> className="mb-4" value={tab} onChange={setTab} tabs={[
        { value: 'OPEN', label: 'Open', count: count('OPEN') },
        { value: 'IN_PROGRESS', label: 'In progress', count: count('IN_PROGRESS') },
        { value: 'RESOLVED', label: 'Resolved', count: count('RESOLVED') },
        { value: 'CLOSED', label: 'Closed', count: count('CLOSED') },
        { value: 'ALL', label: 'All', count: all.length },
      ]} />
      <DataTable
        rows={data ? rows : null}
        loading={loading}
        error={error}
        onRetry={refetch}
        columns={cols}
        rowKey={(t) => t.id}
        searchable={(t) => t.id + t.subject + t.name + t.email}
        onRowClick={(t) => nav(`/admin/support/${t.id}`)}
        defaultSort={{ key: 'updated', dir: 'desc' }}
        filters={
          <>
            <FilterSelect label="Priority" value={priority} onChange={setPriority} options={[{ value: '', label: 'Any priority' }, ...['URGENT', 'HIGH', 'MEDIUM', 'LOW'].map((p) => ({ value: p, label: p[0] + p.slice(1).toLowerCase() }))]} />
            <FilterSelect label="Topic" value={topic} onChange={setTopic} options={[{ value: '', label: 'All topics' }, ...['Sales', 'Support', 'Billing', 'Enterprise', 'Bug'].map((t) => ({ value: t, label: t }))]} />
          </>
        }
      />
    </>
  );
}
