import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BellOff, CheckCheck, Settings2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, PriceChange, Skeleton, Switch, Tabs } from '@/components/ui';
import { notifyDataChanged } from '@/components/layout/AppLayout';
import { alertsApi, type AlertRow } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { cn, money, timeAgo } from '@/lib/utils';
import type { AlertType } from '@/types';
import { alertMeta } from './alertMeta';

type TabKey = 'ALL' | AlertType;
const PAGE = 15;

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

export default function AlertsCenter() {
  useDocumentTitle('Alerts');
  const [params, setParams] = useSearchParams();
  const tab = (params.get('type') as TabKey) || 'ALL';
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const { data, loading, error, refetch, setData } = useApi(() => alertsApi.list());

  const filtered = useMemo(
    () => (data ?? []).filter((a) => (tab === 'ALL' || a.type === tab) && (!unreadOnly || !a.isRead)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [data, tab, unreadOnly],
  );
  const groups = useMemo(() => {
    const m = new Map<string, AlertRow[]>();
    filtered.slice(0, limit).forEach((a) => {
      const k = dayLabel(a.createdAt);
      m.set(k, [...(m.get(k) ?? []), a]);
    });
    return [...m.entries()];
  }, [filtered, limit]);

  const unread = (data ?? []).filter((a) => !a.isRead).length;
  const count = (t: AlertType) => (data ?? []).filter((a) => a.type === t && !a.isRead).length;

  const toggleRead = async (a: AlertRow) => {
    setData((d) => d?.map((x) => (x.id === a.id ? { ...x, isRead: !a.isRead } : x)) ?? null);
    await alertsApi.markRead(a.id, !a.isRead);
    notifyDataChanged();
  };
  const markAll = async () => {
    setData((d) => d?.map((x) => ({ ...x, isRead: true })) ?? null);
    await alertsApi.markAllRead();
    notifyDataChanged();
  };

  return (
    <>
      <PageHeader
        title="Alerts"
        subtitle={unread ? `${unread} unread alert${unread === 1 ? '' : 's'}` : 'You are all caught up'}
        actions={
          <>
            <Button variant="outline" icon={<Settings2 className="h-4 w-4" />} to="/app/alerts/settings">Alert settings</Button>
            <Button icon={<CheckCheck className="h-4 w-4" />} disabled={!unread} onClick={markAll}>Mark all as read</Button>
          </>
        }
      />
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-2 px-4 pt-2 lg:flex-row lg:items-end lg:justify-between">
          <Tabs<TabKey>
            className="border-b-0"
            value={tab}
            onChange={(v) => { setLimit(PAGE); setParams(v === 'ALL' ? {} : { type: v }); }}
            tabs={[{ value: 'ALL', label: 'All', count: unread }, ...(Object.keys(alertMeta) as AlertType[]).map((t) => ({ value: t, label: alertMeta[t].label, count: count(t) || undefined }))]}
          />
          <div className="pb-2"><Switch checked={unreadOnly} onChange={setUnreadOnly} label="Unread only" /></div>
        </div>
        <div className="border-t border-slate-100">
          {error ? <ErrorState onRetry={refetch} /> : loading ? (
            <div className="space-y-3 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
          ) : filtered.length === 0 ? (
            <EmptyState icon={<BellOff className="h-7 w-7" />} title="No alerts here" description={unreadOnly ? 'No unread alerts for this filter.' : 'When competitor prices change, alerts appear here.'} />
          ) : (
            groups.map(([day, items]) => (
              <section key={day}>
                <h3 className="sticky top-0 bg-slate-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{day}</h3>
                <ul className="divide-y divide-slate-100">
                  {items.map((a) => {
                    const m = alertMeta[a.type];
                    return (
                      <li key={a.id} className={cn('flex gap-3 px-4 py-3.5 transition hover:bg-slate-50', !a.isRead && 'bg-primary-50/40')}>
                        <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', m.bg)}>{m.icon}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link to={`/app/products/${a.productId}`} className="font-semibold text-slate-900 hover:text-primary-700">{a.productName}</Link>
                            <Badge tone={m.tone}>{m.label}</Badge>
                            {a.competitorName && <span className="text-xs text-slate-500">· {a.competitorName}</span>}
                          </div>
                          <p className="mt-0.5 text-sm text-slate-600">{a.message}</p>
                          {a.oldValue !== undefined && a.newValue !== undefined && (
                            <p className="nums mt-1 flex items-center gap-2 text-sm">
                              <span className="text-slate-400 line-through">{money(a.oldValue)}</span>→<span className="font-semibold text-slate-900">{money(a.newValue)}</span>
                              <PriceChange value={a.changePercent} />
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <span className="text-xs text-slate-400">{timeAgo(a.createdAt)}</span>
                          <button onClick={() => toggleRead(a)} className="text-xs font-medium text-primary-600 hover:underline">{a.isRead ? 'Mark unread' : 'Mark read'}</button>
                          {!a.isRead && <span className="h-2 w-2 rounded-full bg-primary-600" aria-label="Unread" />}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </div>
        {filtered.length > limit && (
          <div className="border-t border-slate-100 p-3 text-center">
            <Button variant="ghost" onClick={() => setLimit((l) => l + PAGE)}>Load more ({filtered.length - limit} more)</Button>
          </div>
        )}
      </div>
      <Card className="mt-6" padded>
        <p className="text-sm text-slate-600">Alerts are kept for 90 days. Change which events notify you, the change threshold and email delivery in <Link to="/app/alerts/settings" className="link">alert settings</Link>.</p>
      </Card>
    </>
  );
}
