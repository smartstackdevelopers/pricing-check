import { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Lock, Plus, Trash2 } from 'lucide-react';
import { Badge, Banner, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, RadioCards, Skeleton } from '@/components/ui';
import { ApiError, accountApi, billingApi } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { date, timeAgo } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import type { ApiKey } from '@/types';

const API_PLANS = ['business', 'enterprise'];

/** Settings → API keys (visible when the "Public API" feature flag is on; owners only). */
export default function ApiKeys() {
  const toast = useToast();
  const keys = useApi(() => accountApi.apiKeys());
  const sub = useApi(() => billingApi.subscription());
  const [create, setCreate] = useState(false);
  const [revoke, setRevoke] = useState<ApiKey | null>(null);

  if (sub.loading) return <Skeleton className="h-48" />;
  const allowed = sub.data && API_PLANS.includes(sub.data.plan.slug);

  if (!allowed) {
    return (
      <Card>
        <EmptyState
          icon={<Lock className="h-7 w-7" />}
          title="API access is part of the Business plan"
          description="Connect your ERP, BI tool or repricing scripts to your price data with a REST API."
          action={<Button to="/app/billing/plans">See plans</Button>}
        />
      </Card>
    );
  }

  return (
    <>
      <Card
        title="API keys"
        subtitle="Use these keys to call the REST API from your own systems. Treat them like passwords."
        action={<Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setCreate(true)}>Create key</Button>}
        padded={false}
      >
        {keys.loading ? (
          <div className="p-5"><Skeleton className="h-20" /></div>
        ) : !keys.data?.length ? (
          <EmptyState icon={<KeyRound className="h-7 w-7" />} title="No API keys yet" description="Create a key to start using the API." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {keys.data.map((k) => (
              <li key={k.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                    {k.name}
                    <Badge tone={k.scope === 'READ' ? 'gray' : 'orange'}>{k.scope === 'READ' ? 'Read only' : 'Read & write'}</Badge>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    <span className="font-mono">{k.prefix}••••••••</span> · created {date(k.createdAt)} · {k.lastUsedAt ? `last used ${timeAgo(k.lastUsedAt)}` : 'never used'}
                  </p>
                </div>
                <Button size="sm" variant="outline" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setRevoke(k)}>Revoke</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Quick start">
        <pre className="scrollbar-thin overflow-x-auto rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">{`curl https://api.smartstackdevelopers.com/v1/products \\
  -H "Authorization: Bearer <YOUR_API_KEY>"`}</pre>
        <p className="mt-3 text-sm text-slate-600">Rate limit: 60 requests per minute per key. Read-only keys can list products, competitors, prices and price history.</p>
      </Card>
      <CreateKeyModal open={create} onClose={() => setCreate(false)} onCreated={keys.reload} />
      <ConfirmDialog
        open={!!revoke}
        onClose={() => setRevoke(null)}
        title={`Revoke “${revoke?.name}”?`}
        message="Any system using this key stops working immediately. This cannot be undone."
        confirmLabel="Revoke key"
        onConfirm={async () => {
          await accountApi.revokeApiKey(revoke!.id);
          setRevoke(null);
          toast.success('API key revoked');
          keys.reload();
        }}
      />
    </>
  );
}

function CreateKeyModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [scope, setScope] = useState<ApiKey['scope']>('READ');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) { setName(''); setScope('READ'); setErr(''); setSecret(null); setCopied(false); }
  }, [open]);

  const submit = async () => {
    if (name.trim().length < 2) return setErr('Give the key a name so you know where it is used.');
    setBusy(true);
    try {
      const r = await accountApi.createApiKey(name.trim(), scope);
      setSecret(r.secret);
      onCreated();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not create key');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(secret ?? '');
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  if (secret) {
    return (
      <Modal open={open} onClose={onClose} title="Copy your new API key" footer={<Button onClick={onClose} disabled={!copied}>{copied ? 'Done' : 'Copy the key to continue'}</Button>}>
        <Banner tone="amber" title="This is the only time the full key is shown">Store it somewhere safe, like a password manager or your server’s secret store.</Banner>
        <div className="mt-4 flex gap-2">
          <Input readOnly value={secret} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="API key" />
          <Button variant="outline" icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>
        </div>
        {!copied && <button className="mt-3 text-xs text-slate-500 underline" onClick={() => setCopied(true)}>I’ve saved it another way</button>}
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="Create API key" footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>Create key</Button></>}>
      <div className="space-y-4">
        <Field label="Key name" required error={err}><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Power BI dashboard" invalid={!!err} autoFocus /></Field>
        <Field label="Permissions">
          <RadioCards value={scope} onChange={setScope} options={[{ value: 'READ', label: 'Read only', description: 'Recommended for reporting tools' }, { value: 'READ_WRITE', label: 'Read & write', description: 'Can also add and update products' }]} />
        </Field>
      </div>
    </Modal>
  );
}
