import { useEffect, useState } from 'react';
import { CheckCircle2, Info, Loader2, TriangleAlert } from 'lucide-react';
import { Button, Field, Input, Modal, Select } from '@/components/ui';
import { ApiError, competitorProductsApi, competitorsApi } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { domainOf, isPrivateHost, isValidUrl, money } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import { notifyDataChanged } from '@/components/layout/AppLayout';
import * as db from '@/mock/seed';

/** Spec §7 Module 3 — "Add Competitor URL (modal)". */
export function AddUrlModal({ open, onClose, productId, productName, onAdded, onLimit }: {
  open: boolean; onClose: () => void; productId: string; productName: string; onAdded: () => void; onLimit: (msg: string) => void;
}) {
  const toast = useToast();
  const comps = useApi(() => competitorsApi.list(), [open]);
  const [competitorId, setCompetitorId] = useState('');
  const [newName, setNewName] = useState('');
  const [url, setUrl] = useState('');
  const [v, setV] = useState<{ state: 'idle' | 'checking' | 'ok' | 'error'; msg?: string; price?: number; supported?: boolean }>({ state: 'idle' });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setCompetitorId('');
      setNewName('');
      setUrl('');
      setV({ state: 'idle' });
      setErr({});
    }
  }, [open]);

  // auto-select competitor matching the URL domain
  useEffect(() => {
    const d = domainOf(url);
    const match = comps.data?.find((c) => c.domain === d);
    if (match) setCompetitorId(match.id);
  }, [url, comps.data]);

  const validate = async () => {
    if (!isValidUrl(url)) return setErr({ url: 'Enter a valid URL starting with http:// or https://' });
    if (isPrivateHost(url)) return setErr({ url: 'Private or local addresses are not allowed.' });
    setErr({});
    setV({ state: 'checking' });
    try {
      const r = await competitorProductsApi.validateUrl(url, productId);
      setV({ state: 'ok', price: r.preview.price, supported: r.supported });
    } catch (e) {
      setV({ state: 'error', msg: e instanceof ApiError ? e.message : 'Validation failed' });
    }
  };

  const save = async () => {
    const er: Record<string, string> = {};
    if (!competitorId) er.competitor = 'Choose a competitor.';
    if (competitorId === '__new' && newName.trim().length < 2) er.newName = 'Enter the competitor name.';
    if (v.state !== 'ok') er.url = 'Validate the URL first.';
    setErr(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    try {
      let cid = competitorId;
      if (cid === '__new') {
        const d = domainOf(url);
        const existing = db.competitors.find((c) => c.domain === d);
        cid = existing ? existing.id : (await competitorsApi.create({ name: newName, websiteUrl: `https://${d}` })).id;
      }
      await competitorProductsApi.add(productId, { competitorId: cid, url });
      toast.success('Competitor URL added', 'The first price check has been queued.');
      notifyDataChanged();
      onAdded();
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PLAN_LIMIT_REACHED') {
        onClose();
        onLimit(e.message);
      } else toast.error('Could not add URL', e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add competitor URL"
      description={`Track a competitor’s page for ${productName}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} loading={saving} disabled={v.state !== 'ok'}>Save & start monitoring</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Competitor product URL" required error={err.url}>
          <div className="flex gap-2">
            <Input value={url} onChange={(e) => { setUrl(e.target.value); setV({ state: 'idle' }); }} placeholder="https://www.competitor.com/product/…" invalid={!!err.url} autoFocus />
            <Button variant="outline" onClick={validate} loading={v.state === 'checking'} disabled={!url}>Validate</Button>
          </div>
        </Field>
        {v.state === 'checking' && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Checking URL safety, robots.txt and extracting price…</p>}
        {v.state === 'error' && <p className="flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"><TriangleAlert className="h-4 w-4 shrink-0" /> {v.msg}</p>}
        {v.state === 'ok' && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4" /> Found {money(v.price)} · In stock</p>
            <p className="mt-0.5 text-xs">{v.supported ? 'Supported site — extraction rules available.' : 'Not on the supported list yet — generic extraction will be used.'}</p>
          </div>
        )}
        <Field label="Competitor" required error={err.competitor}>
          <Select value={competitorId} onChange={(e) => setCompetitorId(e.target.value)} invalid={!!err.competitor}>
            <option value="">Select competitor</option>
            {comps.data?.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.domain})</option>)}
            <option value="__new">+ Create new competitor</option>
          </Select>
        </Field>
        {competitorId === '__new' && (
          <Field label="New competitor name" required error={err.newName}>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. TechMart" />
          </Field>
        )}
        <p className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
          <Info className="mt-0.5 h-4 w-4 shrink-0" /> Check frequency comes from your plan ({db.plans.find((p) => p.id === db.subscription.planId)?.checkIntervalHours}h). Only public product pages are monitored.
        </p>
      </div>
    </Modal>
  );
}
