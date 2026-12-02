import { useState } from 'react';
import { Eraser, Pause, Play, RotateCcw, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, DataTable, Drawer, FilterSelect, KeyValue, PageHeader, StatusPill, type Column } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, dateTime, timeAgo } from '@/lib/utils';
import { usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Job, JobStatus } from '@/types';

const statuses: JobStatus[] = ['waiting', 'active', 'completed', 'failed', 'delayed'];

export default function Jobs() {
  useDocumentTitle('Jobs');
  const toast = useToast();
  const { isSuperAdmin } = usePermissions();
  const { data, loading, error, refetch, reload } = useApi(() => adminApi.jobs());
  const [queue, setQueue] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<Job | null>(null);
  const [paused, setPaused] = useState<string[]>([]);
  const [confirmRemove, setConfirmRemove] = useState<string[] | null>(null);

  const all = data ?? [];
  const queues = [...new Set(all.map((j) => j.queue))];
  const rows = all.filter((j) => (!queue || j.queue === queue) && (!status || j.status === status));
  const inQueue = all.filter((j) => !queue || j.queue === queue);
  const failedIds = inQueue.filter((j) => j.status === 'failed').map((j) => j.id);
  const completedIds = inQueue.filter((j) => j.status === 'completed').map((j) => j.id);
  const [confirmClean, setConfirmClean] = useState(false);
  const [confirmPause, setConfirmPause] = useState<string | null>(null);

  const act = async (ids: string[], a: 'retry' | 'remove') => {
    await adminApi.jobAction(ids, a);
    toast.success(`${ids.length} job${ids.length > 1 ? 's' : ''} ${a === 'retry' ? 'queued for retry' : 'removed'}`);
    setSelected([]);
    setDetail(null);
    reload();
  };

  const cols: Column<Job>[] = [
    { key: 'id', header: 'Job', cell: (j) => <span className="font-mono text-xs text-slate-600">{j.id}</span> },
    { key: 'queue', header: 'Queue', cell: (j) => <span className="font-mono text-xs font-semibold">{j.queue}</span> },
    { key: 'url', header: 'Target', cell: (j) => <div className="max-w-[260px]"><p className="truncate text-sm text-slate-900">{j.domain}</p><p className="truncate text-xs text-slate-500">{j.organization}</p></div> },
    { key: 'attempts', header: 'Attempts', sortValue: (j) => j.attempts, cell: (j) => <span className={cn('nums text-xs', j.attempts >= j.maxAttempts && 'font-semibold text-rose-600')}>{j.attempts}/{j.maxAttempts}</span> },
    { key: 'dur', header: 'Duration', sortValue: (j) => j.durationMs ?? 0, cell: (j) => <span className="nums text-xs">{j.durationMs ? `${(j.durationMs / 1000).toFixed(1)}s` : '—'}</span> },
    { key: 'at', header: 'Created', sortValue: (j) => j.createdAt, cell: (j) => <span className="text-xs text-slate-500">{timeAgo(j.createdAt)}</span> },
    { key: 'status', header: 'Status', cell: (j) => <StatusPill status={j.status} /> },
  ];

  return (
    <>
      <PageHeader
        title="Jobs"
        subtitle="Background queues (BullMQ). Click a job for details."
        actions={isSuperAdmin && (
          <>
            <Button variant="outline" icon={<RotateCcw className="h-4 w-4" />} disabled={!failedIds.length} onClick={() => act(failedIds, 'retry')}>Retry all failed ({failedIds.length})</Button>
            <Button variant="outline" icon={<Eraser className="h-4 w-4" />} disabled={!completedIds.length} onClick={() => setConfirmClean(true)}>Clean completed ({completedIds.length})</Button>
          </>
        )}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {queues.map((q) => {
          const js = all.filter((j) => j.queue === q);
          const isPaused = paused.includes(q);
          return (
            <div key={q} className={cn('card p-4', isPaused && 'ring-2 ring-amber-400')}>
              <div className="flex items-center justify-between">
                <p className="font-mono text-sm font-semibold text-slate-900">{q}</p>
                {isSuperAdmin && (
                  <button
                    aria-label={isPaused ? 'Resume queue' : 'Pause queue'}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100"
                    onClick={() => {
                      if (!isPaused) return setConfirmPause(q);
                      setPaused((p) => p.filter((x) => x !== q));
                      toast.info(`Queue ${q} resumed`);
                    }}
                  >
                    {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  </button>
                )}
              </div>
              {isPaused && <p className="text-xs font-semibold text-amber-600">Paused</p>}
              <div className="mt-2 grid grid-cols-3 gap-1 text-center text-xs">
                <div><p className="nums font-bold text-slate-900">{js.filter((j) => j.status === 'waiting').length}</p><p className="text-slate-500">waiting</p></div>
                <div><p className="nums font-bold text-teal-600">{js.filter((j) => j.status === 'active').length}</p><p className="text-slate-500">active</p></div>
                <div><p className="nums font-bold text-rose-600">{js.filter((j) => j.status === 'failed').length}</p><p className="text-slate-500">failed</p></div>
              </div>
            </div>
          );
        })}
      </div>
      <DataTable
        rows={data ? rows : null}
        loading={loading}
        error={error}
        onRetry={refetch}
        columns={cols}
        rowKey={(j) => j.id}
        searchable={(j) => j.id + j.url + j.organization}
        onRowClick={setDetail}
        defaultSort={{ key: 'at', dir: 'desc' }}
        selectable
        selected={selected}
        onSelectedChange={setSelected}
        bulkBar={(ids) => (
          <>
            <Button size="sm" variant="outline" icon={<RotateCcw className="h-4 w-4" />} onClick={() => act(ids, 'retry')}>Retry</Button>
            <Button size="sm" variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmRemove(ids)}>Remove</Button>
          </>
        )}
        filters={
          <>
            <FilterSelect label="Queue" value={queue} onChange={setQueue} options={[{ value: '', label: 'All queues' }, ...queues.map((q) => ({ value: q, label: q }))]} />
            <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: '', label: 'All statuses' }, ...statuses.map((s) => ({ value: s, label: s[0]!.toUpperCase() + s.slice(1) }))]} />
          </>
        }
      />
      <Drawer
        open={!!detail}
        onClose={() => setDetail(null)}
        title={`Job ${detail?.id}`}
        description={detail?.queue}
        footer={detail && (
          <>
            <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmRemove([detail.id])}>Remove</Button>
            <Button icon={<RotateCcw className="h-4 w-4" />} disabled={detail.status === 'active'} onClick={() => act([detail.id], 'retry')}>Retry now</Button>
          </>
        )}
      >
        {detail && (
          <div className="space-y-5">
            <KeyValue items={[
              { label: 'Status', value: <StatusPill status={detail.status} /> },
              { label: 'Attempts', value: `${detail.attempts} of ${detail.maxAttempts}` },
              { label: 'Organization', value: detail.organization },
              { label: 'Method', value: detail.method ?? '—' },
              { label: 'Duration', value: detail.durationMs ? `${detail.durationMs} ms` : '—' },
              { label: 'Created', value: dateTime(detail.createdAt) },
            ]} />
            <div><p className="label">URL</p><a href={detail.url} target="_blank" rel="noreferrer noopener" className="link break-all text-sm">{detail.url}</a></div>
            {detail.error && <div><p className="label">Error</p><pre className="whitespace-pre-wrap rounded-lg bg-rose-50 p-3 font-mono text-xs text-rose-800">{detail.error}</pre></div>}
            <div><p className="label">Payload</p><pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100">{JSON.stringify({ competitorProductId: `cp_${detail.id.slice(-6)}`, url: detail.url, attempt: detail.attempts }, null, 2)}</pre></div>
          </div>
        )}
      </Drawer>
      <ConfirmDialog
        open={!!confirmRemove}
        onClose={() => setConfirmRemove(null)}
        title={`Remove ${confirmRemove?.length} job(s)?`}
        message="Removed jobs are deleted from the queue and will not run."
        confirmLabel="Remove"
        onConfirm={async () => { await act(confirmRemove!, 'remove'); setConfirmRemove(null); }}
      />
      <ConfirmDialog
        open={confirmClean}
        danger={false}
        onClose={() => setConfirmClean(false)}
        title={`Clean ${completedIds.length} completed job(s)?`}
        message={<>Completed jobs {queue ? <>in <b className="font-mono">{queue}</b> </> : 'in all queues '}are removed from Redis to free memory. Their results are already saved, so nothing is lost.</>}
        confirmLabel="Clean completed"
        onConfirm={async () => {
          await adminApi.jobAction(completedIds, 'remove');
          toast.success(`${completedIds.length} completed job(s) cleaned`);
          setConfirmClean(false);
          reload();
        }}
      />
      <ConfirmDialog
        open={!!confirmPause}
        onClose={() => setConfirmPause(null)}
        title={`Pause the ${confirmPause} queue?`}
        message="Workers stop taking new jobs from this queue until it is resumed; waiting jobs pile up. This action is recorded in the activity log."
        confirmLabel="Pause queue"
        onConfirm={() => {
          setPaused((p) => [...p, confirmPause!]);
          toast.info(`Queue ${confirmPause} paused`);
          setConfirmPause(null);
        }}
      />
    </>
  );
}
