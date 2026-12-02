import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Copy, Download, KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import { Banner, Button, Checkbox, Field, Input, Stepper } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError, authApi } from '@/lib/api';
import { useDocumentTitle } from '@/lib/hooks';
import { cn } from '@/lib/utils';

function hashString(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h >>> 0;
}

/**
 * Second login step for staff (Super admin / Support admin).
 * - First time: set up an authenticator app (scan QR → enter code → save recovery codes).
 * - Afterwards: enter the 6-digit code, or a recovery code.
 */
export default function TwoFactor() {
  const { pendingMfa, completeMfa, cancelMfa } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  // Snapshot once: completing the step clears the pending state, but this screen must stay up to show recovery codes.
  const [pending] = useState(() => pendingMfa());
  const setup = !!pending && !pending.enrolled;
  useDocumentTitle(setup ? 'Set up two-factor authentication' : 'Two-factor authentication');

  const [secret, setSecret] = useState('');
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [savedCodes, setSavedCodes] = useState(false);
  const [copied, setCopied] = useState(false);
  const [trust, setTrust] = useState(false);

  useEffect(() => {
    if (setup && pending) authApi.mfaSetup(pending.user.email).then((r) => setSecret(r.secret));
  }, [setup, pending]);

  if (!pending) return <Navigate to="/login" replace />;

  const next = params.get('next');
  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/admin/overview';
  const locked = attempts >= 5;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (locked) return;
    const value = code.trim();
    if (!useRecovery && !/^\d{6}$/.test(value)) return setError('Enter the 6-digit code from your authenticator app.');
    setBusy(true);
    setError('');
    try {
      await completeMfa(value, useRecovery ? 'recovery' : 'totp');
      if (setup) setCodes(await authApi.recoveryCodes());
      else nav(target, { replace: true });
    } catch (err) {
      const n = attempts + 1;
      setAttempts(n);
      setError(n >= 5 ? 'Too many incorrect codes. Start again from the login page.' : err instanceof ApiError ? err.message : 'Verification failed.');
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    cancelMfa();
    nav('/login', { replace: true });
  };

  /* ---------- Step 3 (setup): recovery codes ---------- */
  if (codes) {
    const text = `Smart Stack Developers recovery codes for ${pending.user.email}\n\n${codes.join('\n')}\n\nEach code can be used once.`;
    return (
      <div>
        <Stepper steps={['Install app', 'Verify', 'Recovery codes']} current={2} />
        <h1 className="mt-8 text-2xl font-extrabold">Save your recovery codes</h1>
        <p className="mt-2 text-sm text-slate-500">If you lose your phone, each of these codes lets you sign in once. Store them somewhere safe — they won’t be shown again.</p>
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm">
          {codes.map((c) => <span key={c} className="text-center text-slate-800">{c}</span>)}
        </div>
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="outline" icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); } catch { /* ignore */ } }}>{copied ? 'Copied' : 'Copy'}</Button>
          <Button
            size="sm"
            variant="outline"
            icon={<Download className="h-4 w-4" />}
            onClick={() => {
              const a = document.createElement('a');
              a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
              a.download = 'smartstack-recovery-codes.txt';
              a.click();
              URL.revokeObjectURL(a.href);
            }}
          >
            Download
          </Button>
        </div>
        <div className="mt-6"><Checkbox checked={savedCodes} onChange={(e) => setSavedCodes(e.target.checked)} label="I have saved my recovery codes" /></div>
        <Button className="mt-5" block size="lg" disabled={!savedCodes} onClick={() => nav(target, { replace: true })}>Continue to admin panel</Button>
      </div>
    );
  }

  return (
    <div>
      {setup && <Stepper steps={['Install app', 'Verify', 'Recovery codes']} current={1} />}
      <div className={cn('flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-600', setup ? 'mt-8' : '')}>
        <ShieldCheck className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-2xl font-extrabold">{setup ? 'Set up two-factor authentication' : 'Two-factor authentication'}</h1>
      <p className="mt-2 text-sm text-slate-500">
        {setup
          ? 'Staff accounts must use an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Authy…).'
          : useRecovery ? 'Enter one of the recovery codes you saved when you set up two-factor authentication.' : `Enter the 6-digit code from your authenticator app for ${pending.user.email}.`}
      </p>

      {setup && (
        <div className="mt-6 flex flex-col items-center gap-4 rounded-xl border border-slate-200 p-5 sm:flex-row sm:items-start">
          <DemoQr seed={secret || pending.user.email} />
          <div className="min-w-0 text-sm">
            <p className="flex items-center gap-2 font-semibold text-slate-900"><Smartphone className="h-4 w-4" /> 1. Scan this QR code</p>
            <p className="mt-1 text-slate-500">Can’t scan? Enter this key manually:</p>
            <p className="mt-1 break-all rounded-md bg-slate-100 px-2 py-1 font-mono text-xs tracking-wider text-slate-800">{secret ? secret.replace(/(.{4})/g, '$1 ').trim() : '…'}</p>
            <p className="mt-3 font-semibold text-slate-900">2. Enter the 6-digit code it shows</p>
          </div>
        </div>
      )}

      {error && <div className="mt-5"><Banner tone="red" title={error} /></div>}

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <Field label={useRecovery ? 'Recovery code' : 'Authentication code'} htmlFor="mfa-code">
          <Input
            id="mfa-code"
            autoFocus
            autoComplete="one-time-code"
            inputMode={useRecovery ? 'text' : 'numeric'}
            maxLength={useRecovery ? 9 : 6}
            value={code}
            onChange={(e) => setCode(useRecovery ? e.target.value.toLowerCase() : e.target.value.replace(/\D/g, ''))}
            placeholder={useRecovery ? 'xxxx-xxxx' : '123456'}
            className="text-center font-mono text-xl tracking-[0.4em]"
            disabled={locked}
          />
        </Field>
        {!setup && <Checkbox checked={trust} onChange={(e) => setTrust(e.target.checked)} label="Don’t ask again on this device for 30 days" />}
        <Button type="submit" block size="lg" loading={busy} disabled={locked} icon={<KeyRound className="h-4 w-4" />}>{setup ? 'Verify and turn on' : 'Verify'}</Button>
      </form>

      <div className="mt-5 flex items-center justify-between text-sm">
        <button type="button" onClick={back} className="text-slate-500 hover:text-slate-800">← Back to login</button>
        {!setup && (
          <button type="button" className="link" onClick={() => { setUseRecovery((v) => !v); setCode(''); setError(''); }}>
            {useRecovery ? 'Use authenticator app' : 'Use a recovery code'}
          </button>
        )}
      </div>
      <p className="mt-6 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
        Demo: any 6 digits work (000000 is rejected); recovery codes look like <span className="font-mono">ab12-cd34</span>. Lost access? <Link to="/contact" className="underline">Contact a super admin</Link> to reset 2FA.
      </p>
    </div>
  );
}

/** Placeholder QR pattern for the mock. With the real API, render `otpauthUrl` with a QR library instead. */
function DemoQr({ seed }: { seed: string }) {
  const n = 21;
  const h = hashString(seed);
  const finder = (x: number, y: number) => {
    const inBox = (ox: number, oy: number) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7;
    for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]] as const) {
      if (inBox(ox, oy)) {
        const dx = x - ox, dy = y - oy;
        return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4) ? 1 : 0;
      }
    }
    return -1;
  };
  const cells: JSX.Element[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const f = finder(x, y);
      const on = f === -1 ? ((h >>> ((x * 7 + y * 13) % 31)) ^ (x * y + x + y)) & 1 : f;
      if (on) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />);
    }
  }
  return (
    <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} className="h-36 w-36 shrink-0 rounded-lg border border-slate-200 bg-white p-1" role="img" aria-label="QR code for authenticator app">
      <g fill="#0B1437">{cells}</g>
    </svg>
  );
}
