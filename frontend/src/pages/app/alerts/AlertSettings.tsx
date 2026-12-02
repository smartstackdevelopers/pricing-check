import { useEffect, useState } from 'react';
import { Mail, Bell, Plus, Save, Trash2 } from 'lucide-react';
import { Button, Card, Field, Input, PageHeader, PageLoader, RadioCards, Select, Switch } from '@/components/ui';
import { alertsApi, productsApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { usePermissions } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { AlertOverride, AlertSetting } from '@/types';
import { alertMeta } from './alertMeta';

export default function AlertSettings() {
  useDocumentTitle('Alert settings');
  const toast = useToast();
  const { canEdit } = usePermissions();
  const { data, loading } = useApi(() => alertsApi.settings());
  const [rules, setRules] = useState<AlertSetting[]>([]);
  const [threshold, setThreshold] = useState('1');
  const [thresholdType, setThresholdType] = useState<'PERCENT' | 'AMOUNT'>('PERCENT');
  const [emailMode, setEmailMode] = useState<'INSTANT' | 'DIGEST'>('INSTANT');
  const [digestTime, setDigestTime] = useState('08:00');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const products = useApi(() => productsApi.list());
  const [overrides, setOverrides] = useState<AlertOverride[]>([]);
  const [pick, setPick] = useState('');

  useEffect(() => {
    if (!data) return;
    setRules(data.rules.map((r) => ({ ...r })));
    setOverrides(data.overrides.map((o) => ({ ...o })));
    setThreshold(String(data.threshold));
    setThresholdType(data.thresholdType);
    setEmailMode(data.emailMode);
    setDigestTime(data.digestTime);
  }, [data]);

  if (loading || !data) return <PageLoader />;

  const available = (products.data ?? []).filter((p) => !overrides.some((o) => o.productId === p.id));
  const patch = (id: string, v: Partial<AlertOverride>) => setOverrides((os) => os.map((o) => (o.productId === id ? { ...o, ...v } : o)));
  const addOverride = () => {
    const p = products.data?.find((x) => x.id === pick);
    if (!p) return;
    setOverrides((os) => [...os, { productId: p.id, productName: p.name, threshold: 5, thresholdType: 'PERCENT', muted: false }]);
    setPick('');
  };

  const set = (type: string, key: 'inApp' | 'email', v: boolean) => setRules((rs) => rs.map((r) => (r.type === type ? { ...r, [key]: v } : r)));

  const save = async () => {
    const n = Number(threshold);
    if (Number.isNaN(n) || n < 0 || (thresholdType === 'PERCENT' && n > 100)) {
      setError(thresholdType === 'PERCENT' ? 'Enter a percentage between 0 and 100.' : 'Enter a positive amount.');
      return;
    }
    const bad = overrides.find((o) => !o.muted && (Number.isNaN(o.threshold) || o.threshold < 0 || (o.thresholdType === 'PERCENT' && o.threshold > 100)));
    if (bad) {
      setError('');
      toast.error('Check the product overrides', `“${bad.productName}” needs a valid threshold.`);
      return;
    }
    setError('');
    setSaving(true);
    await alertsApi.saveSettings(rules, overrides);
    await new Promise((r) => setTimeout(r, 200));
    setSaving(false);
    toast.success('Alert settings saved');
  };

  return (
    <>
      <PageHeader
        title="Alert settings"
        breadcrumbs={[{ label: 'Alerts', to: '/app/alerts' }, { label: 'Settings' }]}
        subtitle="Choose which events notify you and how."
        actions={canEdit && <Button icon={<Save className="h-4 w-4" />} loading={saving} onClick={save}>Save settings</Button>}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Alert types" subtitle="Turn each alert on or off for in-app and email" padded={false}>
          <div className="scrollbar-thin overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="th">Event</th>
                <th className="th w-24 text-center"><span className="inline-flex items-center gap-1"><Bell className="h-3.5 w-3.5" /> In-app</span></th>
                <th className="th w-24 text-center"><span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> Email</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rules.map((r) => {
                const m = alertMeta[r.type];
                return (
                  <tr key={r.type}>
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${m.bg}`}>{m.icon}</span>
                        <div><p className="font-semibold text-slate-900">{m.label}</p><p className="text-xs text-slate-500">{m.description}</p></div>
                      </div>
                    </td>
                    <td className="td text-center"><Switch checked={r.inApp} disabled={!canEdit} onChange={(v) => set(r.type, 'inApp', v)} /></td>
                    <td className="td text-center"><Switch checked={r.email} disabled={!canEdit} onChange={(v) => set(r.type, 'email', v)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </Card>
        <div className="space-y-6">
          <Card title="Change threshold" subtitle="Ignore tiny price movements">
            <div className="space-y-3">
              <RadioCards value={thresholdType} onChange={setThresholdType} options={[{ value: 'PERCENT', label: 'Percent' }, { value: 'AMOUNT', label: 'Amount' }]} />
              <Field label="Only alert when price changes by at least" error={error}>
                <Input type="number" min={0} step="0.5" value={threshold} onChange={(e) => setThreshold(e.target.value)} disabled={!canEdit} suffix={thresholdType === 'PERCENT' ? '%' : 'USD'} invalid={!!error} />
              </Field>
              <p className="text-xs text-slate-500">Example: with 1%, a change from $100.00 to $100.50 will not create an alert.</p>
            </div>
          </Card>
          <Card title="Email delivery">
            <div className="space-y-3">
              <RadioCards value={emailMode} onChange={setEmailMode} options={[{ value: 'INSTANT', label: 'Instant', description: 'One email per alert' }, { value: 'DIGEST', label: 'Daily digest', description: 'One summary per day' }]} />
              {emailMode === 'DIGEST' && (
                <Field label="Send digest at">
                  <Select value={digestTime} onChange={(e) => setDigestTime(e.target.value)} options={['06:00', '07:00', '08:00', '09:00', '12:00', '17:00', '20:00'].map((t) => ({ value: t, label: t }))} />
                </Field>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Card
        className="mt-6"
        title="Product overrides"
        subtitle="Use a different threshold for specific products, or mute them completely."
        padded={false}
        action={canEdit && (
          <div className="flex items-center gap-2">
            <Select
              aria-label="Product to override"
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              options={[{ value: '', label: 'Choose a product…' }, ...available.map((p) => ({ value: p.id, label: p.name }))]}
            />
            <Button size="sm" variant="outline" icon={<Plus className="h-4 w-4" />} disabled={!pick} onClick={addOverride}>Add</Button>
          </div>
        )}
      >
        {overrides.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-500">No overrides — every product uses the settings above.</p>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50"><tr><th className="th">Product</th><th className="th">Minimum change</th><th className="th text-center">Mute all alerts</th><th className="th" /></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {overrides.map((o) => (
                  <tr key={o.productId} className={o.muted ? 'bg-slate-50/60' : undefined}>
                    <td className="td font-medium text-slate-900">{o.productName}</td>
                    <td className="td">
                      <div className="flex w-56 items-center gap-2">
                        <Input type="number" min={0} step="0.5" aria-label={`Threshold for ${o.productName}`} value={Number.isNaN(o.threshold) ? '' : o.threshold} disabled={!canEdit || o.muted} onChange={(e) => patch(o.productId, { threshold: e.target.value === '' ? NaN : Number(e.target.value) })} />
                        <Select aria-label="Threshold unit" value={o.thresholdType} disabled={!canEdit || o.muted} onChange={(e) => patch(o.productId, { thresholdType: e.target.value as AlertOverride['thresholdType'] })} options={[{ value: 'PERCENT', label: '%' }, { value: 'AMOUNT', label: 'USD' }]} />
                      </div>
                    </td>
                    <td className="td text-center"><Switch checked={o.muted} disabled={!canEdit} onChange={(v) => patch(o.productId, { muted: v })} /></td>
                    <td className="td text-right">{canEdit && <Button size="xs" variant="ghost" aria-label={`Remove override for ${o.productName}`} onClick={() => setOverrides((os) => os.filter((x) => x.productId !== o.productId))}><Trash2 className="h-3.5 w-3.5" /></Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
