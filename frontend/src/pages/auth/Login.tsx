import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, Clock, ShieldCheck, User } from 'lucide-react';
import { Banner, Button, Checkbox, Field, Input, PasswordInput } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/lib/hooks';
import { ApiError, authApi, billingApi } from '@/lib/api';
import { isEmail } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';

export default function Login() {
  useDocumentTitle('Log in');
  const { login } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<{ code: string; message: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [attempts, setAttempts] = useState(0);

  const doLogin = async (e: string, p: string) => {
    setLoading(true);
    setFormError(null);
    try {
      const r = await login(e, p);
      const next = params.get('next');
      const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : null;
      if (r.status === 'mfa') {
        nav(`/login/verify${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ''}`, { replace: true });
        return;
      }
      nav(safeNext ?? (r.user.role === 'CUSTOMER' ? '/app/dashboard' : '/admin/overview'), { replace: true });
    } catch (err) {
      const n = attempts + 1;
      setAttempts(n);
      if (n >= 5) setFormError({ code: 'LOCKED', message: 'Too many failed attempts. Please wait 15 minutes or reset your password.' });
      else setFormError(err instanceof ApiError ? { code: err.code, message: err.message } : { code: 'ERR', message: 'Something went wrong.' });
    } finally {
      setLoading(false);
    }
  };

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const er: typeof errors = {};
    if (!isEmail(email)) er.email = 'Enter a valid email address.';
    if (!password) er.password = 'Enter your password.';
    setErrors(er);
    if (Object.keys(er).length || attempts >= 5) return;
    doLogin(email, password);
  };

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Welcome back</h1>
      <p className="mt-2 text-slate-500">Log in to your workspace.</p>

      {formError && (
        <div className="mt-6">
          <Banner tone={formError.code === 'ACCOUNT_SUSPENDED' ? 'amber' : 'red'} title={formError.message}>
            {formError.code === 'ACCOUNT_SUSPENDED' && <Link to="/contact" className="underline">Contact support</Link>}
          </Banner>
        </div>
      )}

      <form onSubmit={submit} noValidate className="mt-6 space-y-5">
        <Field label="Email address" error={errors.email} htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!errors.email} placeholder="you@company.com" />
        </Field>
        <Field label="Password" error={errors.password} htmlFor="password">
          <PasswordInput id="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!errors.password} placeholder="••••••••" />
        </Field>
        <div className="flex items-center justify-between">
          <Checkbox label="Remember me" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <Link to="/forgot-password" className="link text-sm">Forgot password?</Link>
        </div>
        <Button type="submit" block size="lg" loading={loading} disabled={attempts >= 5}>Log in</Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Don’t have an account? <Link to="/register" className="link">Start free trial</Link>
      </p>

      <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Demo accounts (frontend preview)</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Button size="sm" variant="outline" icon={<Building2 className="h-3.5 w-3.5" />} onClick={() => { billingApi.demoSetExpired(false); doLogin('owner@mystore.com', 'demo1234'); }}>Customer</Button>
          <Button size="sm" variant="outline" icon={<Clock className="h-3.5 w-3.5" />} onClick={() => { billingApi.demoSetExpired(true); doLogin('owner@mystore.com', 'demo1234'); }}>Expired trial</Button>
          <Button size="sm" variant="outline" icon={<User className="h-3.5 w-3.5" />} onClick={() => doLogin('viewer@mystore.com', 'demo1234')}>Viewer</Button>
          <Button size="sm" variant="outline" icon={<ShieldCheck className="h-3.5 w-3.5" />} onClick={() => doLogin('admin@smartstackdevelopers.com', 'demo1234')}>Super admin</Button>
        </div>
        <button className="mt-3 text-xs text-slate-500 underline" onClick={async () => { await authApi.resendVerification(); toast.info('Tip', 'Any email + 6-char password works. "admin" in the email opens the admin panel.'); }}>
          How does demo login work?
        </button>
      </div>
    </div>
  );
}
