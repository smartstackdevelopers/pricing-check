import { useEffect, useState } from 'react';
import { CalendarClock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Badge, Button, ConfirmDialog, DataTable, Drawer, EmptyState, Field, Input, PageHeader, RadioCards, Select, Switch, type Column } from '@/components/ui';
import { reportsApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { dateTime, isEmail } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import type { ReportSchedule, ReportType } from '@/types';
import { reportTypes } from './Reports';

const empty: ReportSchedule = { id: '', name: '', type: 'COMPARISON', frequency: 'WEEKLY', day: 'Monday', time: '08:00', recipients: [], format: 'CSV', active: true, nextRunAt: new Date().toISOString() };
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function nextRun(s: ReportSchedule) {
  const d = new Date();
  const [h, m] = s.time.split(':').map(Number);
  d.setHours(h!, m!, 0, 0);
  if (s.frequency === 'DAILY') { if (d < new Date()) d.setDate(d.getDate() + 1); }
  else if (s.frequency === 'WEEKLY') {
    const target = (weekdays.indexOf(s.day) + 1) % 7;
    let add = (target - d.getDay() + 7) % 7;
    if (add === 0 && d < new Date()) add = 7;
    d.setDate(d.getDate() + add);
  } else {
    d.setDate(Number(s.day) || 1);
    if (d < new Date()) d.setMonth(d.getMonth() + 1);
  }
  return d.toISOString();
}

export default function ScheduledReports() {
  useDocumentTitle('Scheduled reports');
  const toast = useToast();
  const { data, loading, error, refetch, reload } = useApi(() => reportsApi.schedules());
  const [edit, setEdit] = useState<ReportSchedule | null>(null);
  const [del, setDel] = useState<ReportSchedule | null>(null);

  const toggle = async (s: ReportSchedule) => {
    await reportsApi.saveSchedule({ ...s, active: !s.active });
    toast.success(s.active ? 'Schedule paused' : 'Schedule resumed');
    reload();
  };

  const cols: Column<ReportSchedule>[] = [
    { key: 'name', header: 'Name', sortValue: (s) => s.name, cell: (s) => <div><p className="font-semibold text-slate-900">{s.name}</p><p className="text-xs text-slate-500">{reportTypes[s.type].label} · {s.format}</p></div> },
    { key: 'freq', header: 'Frequency', cell: (s) => <Badge tone="indigo">{s.frequency === 'DAILY' ? `Daily at ${s.time}` : s.frequency === 'WEEKLY' ? `${s.day}s at ${s.time}` : `Monthly, day ${s.day} at ${s.time}`}</Badge> },
    { key: 'rec', header: 'Recipients', cell: (s) => <span className="text-xs text-slate-600">{s.recipients.slice(0, 2).join(', ')}{s.recipients.length > 2 && ` +${s.recipients.length - 2}`}</span> },
    { key: 'next', header: 'Next run', sortValue: (s) => s.nextRunAt, cell: (s) => <span className="text-xs text-slate-500">{s.active ? dateTime(s.nextRunAt) : '—'}</span> },
    { key: 'active', header: 'Active', cell: (s) => <span onClick={(e) => e.stopPropagation()}><Switch checked={s.active} onChange={() => toggle(s)} /></span> },
    {
      key: 'a', header: '', cell: (s) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="xs" variant="ghost" aria-label="Edit" onClick={() => setEdit(s)}><Pencil className="h-3.5 w-3.5" /></Button>
          <Button size="xs" variant="ghost" aria-label="Delete" onClick={() => setDel(s)}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Scheduled reports"
        breadcrumbs={[{ label: 'Reports', to: '/app/reports' }, { label: 'Scheduled' }]}
        subtitle="Reports emailed automatically on a schedule."
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEdit({ ...empty })}>New schedule</Button>}
      />
      <DataTable rows={data} loading={loading} error={error} onRetry={refetch} columns={cols} rowKey={(s) => s.id} onRowClick={setEdit} empty={<EmptyState icon={<CalendarClock className="h-7 w-7" />} title="No schedules yet" description="Send a report to your team every day, week or month." />} />
      <ScheduleDrawer value={edit} onClose={() => setEdit(null)} onSaved={reload} />
      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        title="Delete schedule?"
        message={<>“{del?.name}” will stop being sent.</>}
        confirmLabel="Delete"
        onConfirm={async () => {
          await reportsApi.removeSchedule(del!.id);
          setDel(null);
          toast.success('Schedule deleted');
          reload();
        }}
      />
    </>
  );
}

function ScheduleDrawer({ value, onClose, onSaved }: { value: ReportSchedule | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [s, setS] = useState<ReportSchedule>(empty);
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (value) {
      setS({ ...value });
      setEmail('');
      setErrors({});
    }
  }, [value]);

  const addEmail = () => {
    const e = email.trim();
    if (!e) return;
    if (!isEmail(e)) return setErrors({ ...errors, email: 'Enter a valid email address.' });
    if (!s.recipients.includes(e)) setS({ ...s, recipients: [...s.recipients, e] });
    setEmail('');
    setErrors({ ...errors, email: '' });
  };

  const save = async () => {
    const er: Record<string, string> = {};
    if (!s.name.trim()) er.name = 'Enter a name.';
    if (!s.recipients.length) er.email = 'Add at least one recipient.';
    setErrors(er);
    if (Object.values(er).some(Boolean)) return;
    setSaving(true);
    await reportsApi.saveSchedule({ ...s, nextRunAt: nextRun(s) });
    setSaving(false);
    toast.success(s.id ? 'Schedule updated' : 'Schedule created');
    onSaved();
    onClose();
  };

  return (
    <Drawer
      open={!!value}
      onClose={onClose}
      title={s.id ? 'Edit schedule' : 'New schedule'}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={saving} icon={<CalendarClock className="h-4 w-4" />} onClick={save}>Save schedule</Button></>}
    >
      <div className="space-y-4">
        <Field label="Name" required error={errors.name}><Input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} placeholder="Weekly price comparison" invalid={!!errors.name} /></Field>
        <Field label="Report type">
          <Select value={s.type} onChange={(e) => setS({ ...s, type: e.target.value as ReportType })} options={(Object.keys(reportTypes) as ReportType[]).map((t) => ({ value: t, label: reportTypes[t].label }))} />
        </Field>
        <Field label="Frequency">
          <RadioCards cols={3} value={s.frequency} onChange={(v) => setS({ ...s, frequency: v, day: v === 'MONTHLY' ? '1' : v === 'WEEKLY' ? 'Monday' : '' })} options={[{ value: 'DAILY', label: 'Daily' }, { value: 'WEEKLY', label: 'Weekly' }, { value: 'MONTHLY', label: 'Monthly' }]} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          {s.frequency === 'WEEKLY' && <Field label="Day"><Select value={s.day} onChange={(e) => setS({ ...s, day: e.target.value })} options={weekdays.map((d) => ({ value: d, label: d }))} /></Field>}
          {s.frequency === 'MONTHLY' && <Field label="Day of month"><Select value={s.day} onChange={(e) => setS({ ...s, day: e.target.value })} options={Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} /></Field>}
          <Field label="Time"><Input type="time" value={s.time} onChange={(e) => setS({ ...s, time: e.target.value })} /></Field>
        </div>
        <Field label="Format"><RadioCards value={s.format} onChange={(v) => setS({ ...s, format: v })} options={[{ value: 'CSV', label: 'CSV' }, { value: 'XLSX', label: 'Excel' }]} /></Field>
        <Field label="Recipients" required error={errors.email} hint="Press Enter to add">
          <div className="flex gap-2">
            <Input value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addEmail(); } }} placeholder="name@company.com" invalid={!!errors.email} />
            <Button variant="outline" onClick={addEmail}>Add</Button>
          </div>
        </Field>
        <div className="flex flex-wrap gap-2">
          {s.recipients.map((r) => (
            <span key={r} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
              {r}
              <button aria-label={`Remove ${r}`} onClick={() => setS({ ...s, recipients: s.recipients.filter((x) => x !== r) })}><X className="h-3 w-3" /></button>
            </span>
          ))}
        </div>
        <Switch checked={s.active} onChange={(v) => setS({ ...s, active: v })} label="Active" description="Paused schedules are not sent" />
      </div>
    </Drawer>
  );
}
