import { useEffect, useState } from 'react';
import { AlertTriangle, Save } from 'lucide-react';
import { Banner, Button, Card, ConfirmDialog, Field, Input, PageHeader, PageLoader, Switch, Tabs, Textarea } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useApi, useDocumentTitle } from '@/lib/hooks';
import { isEmail } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import { notifyPlatformChanged } from '@/context/PlatformContext';
import type { PlatformSettings } from '@/types';

type Tab = 'general' | 'monitoring' | 'email' | 'billing' | 'flags' | 'content';

export default function Settings() {
  useDocumentTitle('Platform settings');
  const toast = useToast();
  const { data, loading } = useApi(() => adminApi.settings());
  const [s, setS] = useState<PlatformSettings | null>(null);
  const [tab, setTab] = useState<Tab>('general');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [content, setContent] = useState({ heroTitle: 'Know every competitor price change — automatically', heroSubtitle: 'Track competitor prices, get alerts and win more sales.', footerNote: '© Price Monitor by Smart Stack Developers. All rights reserved.' });
  const [saved, setSaved] = useState<PlatformSettings | null>(null);
  const [confirmMaint, setConfirmMaint] = useState(false);
  useEffect(() => { if (data) { setS(data); setSaved(data); } }, [data]);
  if (loading || !s) return <PageLoader />;

  const dirty = JSON.stringify(s) !== JSON.stringify(saved);
  const num = (k: keyof PlatformSettings, label: string, hint: string, min: number, max: number) => (
    <Field label={label} hint={hint} error={errors[k]}>
      <Input type="number" min={min} max={max} value={s[k] as number} onChange={(e) => setS({ ...s, [k]: Number(e.target.value) })} invalid={!!errors[k]} />
    </Field>
  );

  const save = async (confirmed = false) => {
    const er: Record<string, string> = {};
    if (!isEmail(s.supportEmail)) er.supportEmail = 'Enter a valid email.';
    if (!isEmail(s.fromEmail)) er.fromEmail = 'Enter a valid email.';
    if (s.workerConcurrency < 1 || s.workerConcurrency > 200) er.workerConcurrency = 'Between 1 and 200.';
    if (s.domainRpm < 1 || s.domainRpm > 600) er.domainRpm = 'Between 1 and 600.';
    if (s.retryCount < 0 || s.retryCount > 10) er.retryCount = 'Between 0 and 10.';
    if (s.failureThreshold < 1 || s.failureThreshold > 20) er.failureThreshold = 'Between 1 and 20.';
    setErrors(er);
    if (Object.keys(er).length) return toast.error('Fix the highlighted fields');
    // Turning maintenance on locks every customer out — make the admin confirm it.
    if (s.maintenanceMode && !saved?.maintenanceMode && !confirmed) return setConfirmMaint(true);
    setConfirmMaint(false);
    setSaving(true);
    await adminApi.saveSettings(s);
    notifyPlatformChanged();
    setSaved(s);
    setSaving(false);
    toast.success('Platform settings saved');
  };

  return (
    <>
      <PageHeader title="Platform settings" subtitle="Global configuration. Changes apply to all customers." actions={<Button icon={<Save className="h-4 w-4" />} loading={saving} disabled={!dirty && tab !== 'content'} onClick={() => save()}>Save changes</Button>} />
      {saved?.maintenanceMode && <div className="mb-6"><Banner tone="red" icon={<AlertTriangle className="h-5 w-5" />} title="Maintenance mode is on">Customers see a maintenance page and monitoring is paused.</Banner></div>}
      {dirty && <div className="mb-6"><Banner tone="amber" title="You have unsaved changes">They apply to all customers once you click “Save changes”.</Banner></div>}
      <Tabs<Tab> className="mb-6" value={tab} onChange={setTab} tabs={[
        { value: 'general', label: 'General' }, { value: 'monitoring', label: 'Monitoring' }, { value: 'email', label: 'Email' },
        { value: 'billing', label: 'Billing' }, { value: 'flags', label: 'Feature flags' }, { value: 'content', label: 'Website content' },
      ]} />
      <Card>
        {tab === 'general' && (
          <div className="grid max-w-2xl gap-4">
            <Field label="Platform name"><Input value={s.platformName} onChange={(e) => setS({ ...s, platformName: e.target.value })} /></Field>
            <Field label="Support email" error={errors.supportEmail}><Input type="email" value={s.supportEmail} onChange={(e) => setS({ ...s, supportEmail: e.target.value })} invalid={!!errors.supportEmail} /></Field>
            <Field label="Announcement banner" hint="Shown at the top of the customer dashboard. Leave empty to hide."><Textarea rows={2} maxLength={280} value={s.announcement} onChange={(e) => setS({ ...s, announcement: e.target.value })} placeholder="e.g. New: weekly email digests are here!" /></Field>
            {s.announcement.trim() && (
              <div>
                <p className="label">Preview</p>
                <Banner tone="blue">{s.announcement}</Banner>
              </div>
            )}
            <div className="rounded-lg border border-rose-200 p-4"><Switch checked={s.maintenanceMode} onChange={(v) => setS({ ...s, maintenanceMode: v })} label="Maintenance mode" description="Blocks customer access and pauses all queues" /></div>
          </div>
        )}
        {tab === 'monitoring' && (
          <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
            {num('workerConcurrency', 'Worker concurrency', 'Parallel checks per worker', 1, 200)}
            {num('domainRpm', 'Requests per minute per domain', 'Default politeness limit', 1, 600)}
            {num('retryCount', 'Retries per check', 'With exponential backoff', 0, 10)}
            {num('failureThreshold', 'Failures before FAILING', 'Then the customer is alerted', 1, 20)}
            <Field label="User agent" className="sm:col-span-2"><Input className="font-mono text-xs" value={s.userAgent} onChange={(e) => setS({ ...s, userAgent: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Switch checked={s.respectRobots} onChange={(v) => setS({ ...s, respectRobots: v })} label="Respect robots.txt" description="Skip pages that robots.txt disallows (recommended)" /></div>
          </div>
        )}
        {tab === 'email' && (
          <div className="grid max-w-2xl gap-4">
            <Field label="From address" error={errors.fromEmail}><Input type="email" value={s.fromEmail} onChange={(e) => setS({ ...s, fromEmail: e.target.value })} invalid={!!errors.fromEmail} /></Field>
            <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
              <p className="font-semibold text-slate-900">Transactional templates</p>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">{['Verify email', 'Reset password', 'Team invitation', 'Price alert', 'Daily digest', 'Payment failed', 'Trial ending', 'Scheduled report'].map((x) => <li key={x}>• {x}</li>)}</ul>
            </div>
            <Button variant="outline" className="w-fit" onClick={() => toast.success(`Test email sent to ${s.supportEmail}`)}>Send test email</Button>
          </div>
        )}
        {tab === 'billing' && (
          <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
            {num('trialDays', 'Default trial length (days)', 'For new signups', 0, 60)}
            {num('gracePeriodDays', 'Grace period after failed payment (days)', 'Before monitoring pauses', 0, 30)}
            <p className="text-sm text-slate-500 sm:col-span-2">Stripe keys and webhook secrets are configured as environment variables on the server, not here.</p>
          </div>
        )}
        {tab === 'flags' && (
          <div className="max-w-2xl divide-y divide-slate-100">
            {([['team', 'Team members', 'Allow inviting managers and viewers'], ['analytics', 'Analytics page', 'Show the analytics module to customers'], ['apiAccess', 'Public API', 'Let Business plans create API keys'], ['shopify', 'Shopify import', 'Import products from Shopify (beta)']] as const).map(([k, l, d]) => (
              <div key={k} className="py-3.5 first:pt-0"><Switch checked={s.flags[k]} onChange={(v) => setS({ ...s, flags: { ...s.flags, [k]: v } })} label={l} description={d} /></div>
            ))}
          </div>
        )}
        {tab === 'content' && (
          <div className="grid max-w-2xl gap-4">
            <Field label="Home page headline"><Input value={content.heroTitle} onChange={(e) => setContent({ ...content, heroTitle: e.target.value })} /></Field>
            <Field label="Home page sub-headline"><Textarea rows={2} value={content.heroSubtitle} onChange={(e) => setContent({ ...content, heroSubtitle: e.target.value })} /></Field>
            <Field label="Footer note"><Input value={content.footerNote} onChange={(e) => setContent({ ...content, footerNote: e.target.value })} /></Field>
            <p className="text-xs text-slate-500">FAQ entries, testimonials and legal pages are edited from the CMS section of the API.</p>
          </div>
        )}
      </Card>
      <ConfirmDialog
        open={confirmMaint}
        loading={saving}
        onClose={() => setConfirmMaint(false)}
        title="Turn on maintenance mode?"
        message="Every customer is shown a maintenance page right away and all monitoring queues pause. Staff can still use the admin panel."
        typeToConfirm="MAINTENANCE"
        confirmLabel="Turn on & save"
        onConfirm={() => save(true)}
      />
    </>
  );
}
