import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Lock, Send } from 'lucide-react';
import { Avatar, Badge, Button, Card, ErrorState, Field, KeyValue, PageHeader, PageLoader, Select, StatusPill, Textarea } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, dateTime } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import type { Ticket } from '@/types';

const staff = ['Unassigned', 'Super Admin', 'Nadia Support', 'Omar Support'];

export default function TicketDetail() {
  const { id = '' } = useParams();
  const toast = useToast();
  const { data: t, loading, error, setData, reload } = useApi(() => adminApi.ticket(id), [id]);
  const [body, setBody] = useState('');
  const [internal, setInternal] = useState(false);
  const [sending, setSending] = useState(false);
  useDocumentTitle(t ? `${t.id} · ${t.subject}` : 'Ticket');
  if (loading) return <PageLoader />;
  if (error || !t) return <Card><ErrorState message={error ?? 'Ticket not found'} /></Card>;

  const send = async () => {
    if (body.trim().length < 2) return;
    setSending(true);
    const updated = await adminApi.reply(t.id, body.trim(), internal);
    setData(updated);
    setSending(false);
    setBody('');
    toast.success(internal ? 'Internal note added' : `Reply emailed to ${t.email}`);
  };

  const update = async (patch: Partial<Ticket>, msg: string) => {
    setData({ ...t, ...patch });
    await adminApi.updateTicket(t.id, patch);
    toast.success(msg);
    reload();
  };

  return (
    <>
      <PageHeader
        title={t.subject}
        breadcrumbs={[{ label: 'Support', to: '/admin/support' }, { label: t.id }]}
        subtitle={<span className="flex flex-wrap items-center gap-2"><StatusPill status={t.status} /><StatusPill status={t.priority} /><Badge>{t.topic}</Badge> opened {dateTime(t.createdAt)}</span>}
        actions={t.status !== 'RESOLVED' && t.status !== 'CLOSED' ? <Button variant="success" onClick={() => update({ status: 'RESOLVED' }, 'Ticket resolved')}>Mark resolved</Button> : <Button variant="outline" onClick={() => update({ status: 'OPEN' }, 'Ticket reopened')}>Reopen</Button>}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {t.messages.map((m) => (
            <div key={m.id} className={cn('flex gap-3', m.fromStaff && 'flex-row-reverse')}>
              <Avatar name={m.author} size="sm" />
              <div className={cn('max-w-[85%] rounded-2xl border px-4 py-3', m.internal ? 'border-amber-200 bg-amber-50' : m.fromStaff ? 'border-primary-100 bg-primary-50' : 'border-slate-200 bg-white')}>
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-900">{m.author}</span>
                  {m.internal && <Badge tone="amber"><Lock className="h-3 w-3" /> Internal note</Badge>}
                  <span className="text-slate-400">{dateTime(m.at)}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm text-slate-700">{m.body}</p>
              </div>
            </div>
          ))}
          <Card>
            <div className="mb-3 inline-flex rounded-lg border border-slate-200 p-0.5 text-sm">
              <button onClick={() => setInternal(false)} className={cn('rounded-md px-3 py-1.5 font-medium', !internal ? 'bg-primary-600 text-white' : 'text-slate-600')}>Reply to customer</button>
              <button onClick={() => setInternal(true)} className={cn('flex items-center gap-1 rounded-md px-3 py-1.5 font-medium', internal ? 'bg-amber-500 text-white' : 'text-slate-600')}><Lock className="h-3.5 w-3.5" /> Internal note</button>
            </div>
            <Textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder={internal ? 'Only staff can see this note…' : `Reply to ${t.name}…`} className={cn(internal && 'bg-amber-50/50')} />
            <div className="mt-3 flex items-center justify-between">
              <p className="text-xs text-slate-500">{internal ? 'Not sent to the customer.' : `Sent by email to ${t.email}.`}</p>
              <Button loading={sending} disabled={body.trim().length < 2} icon={<Send className="h-4 w-4" />} onClick={send}>{internal ? 'Add note' : 'Send reply'}</Button>
            </div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Ticket">
            <div className="space-y-4">
              <Field label="Status"><Select value={t.status} onChange={(e) => update({ status: e.target.value as Ticket['status'] }, 'Status updated')} options={[{ value: 'OPEN', label: 'Open' }, { value: 'IN_PROGRESS', label: 'In progress' }, { value: 'RESOLVED', label: 'Resolved' }, { value: 'CLOSED', label: 'Closed' }]} /></Field>
              <Field label="Priority"><Select value={t.priority} onChange={(e) => update({ priority: e.target.value as Ticket['priority'] }, 'Priority updated')} options={['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => ({ value: p, label: p[0] + p.slice(1).toLowerCase() }))} /></Field>
              <Field label="Assignee"><Select value={t.assignee ?? 'Unassigned'} onChange={(e) => update({ assignee: e.target.value === 'Unassigned' ? undefined : e.target.value }, 'Assignee updated')} options={staff.map((s) => ({ value: s, label: s }))} /></Field>
            </div>
          </Card>
          <Card title="Customer">
            <KeyValue cols={1} items={[
              { label: 'Name', value: t.name },
              { label: 'Email', value: <a className="link" href={`mailto:${t.email}`}>{t.email}</a> },
              { label: 'Organization', value: t.organization ?? '— (not a customer yet)' },
              { label: 'Last update', value: dateTime(t.updatedAt) },
            ]} />
          </Card>
        </div>
      </div>
    </>
  );
}
