import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Circle, Sparkles } from 'lucide-react';
import { Button, Checkbox, Field, Input, PasswordInput } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/lib/hooks';
import { ApiError } from '@/lib/api';
import { cn, isEmail } from '@/lib/utils';
import * as db from '@/mock/seed';

export function passwordRules(p: string) {
  return [
    { ok: p.length >= 8, label: 'At least 8 characters' },
    { ok: /[a-zA-Z]/.test(p), label: 'Contains a letter' },
    { ok: /\d/.test(p), label: 'Contains a number' },
  ];
}

export function PasswordStrength({ password }: { password: string }) {
  const rules = passwordRules(password);
  const score = rules.filter((r) => r.ok).length + (password.length >= 12 ? 1 : 0);
  const colors = ['bg-slate-200', 'bg-rose-500', 'bg-amber-500', 'bg-green-500', 'bg-green-600'];
  return (
    <div className="mt-2">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => <span key={i} className={cn('h-1.5 flex-1 rounded-full', i <= score ? colors[score] : 'bg-slate-200')} />)}
      </div>
      <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-3">
        {rules.map((r) => (
          <li key={r.label} className={cn('flex items-center gap-1', r.ok ? 'text-green-600' : 'text-slate-500')}>
            {r.ok ? <Check className="h-3.5 w-3.5" /> : <Circle className="h-3 w-3" />} {r.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Register() {
  useDocumentTitle('Create account');
  const { register } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const plan = db.plans.find((p) => p.slug === params.get('plan'));
  const [form, setForm] = useState({ name: '', email: '', company: '', password: '', terms: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (form.name.trim().length < 2) er.name = 'Enter your full name.';
    if (!isEmail(form.email)) er.email = 'Enter a valid work email.';
    if (form.company.trim().length < 2) er.company = 'Enter your company or store name.';
    if (!passwordRules(form.password).every((r) => r.ok)) er.password = 'Password does not meet the requirements.';
    if (!form.terms) er.terms = 'You must accept the Terms and Privacy Policy.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setLoading(true);
    try {
      await register(form);
      try {
        sessionStorage.setItem('pw_selected_plan', JSON.stringify({ plan: plan?.slug ?? 'growth', cycle: params.get('cycle') ?? 'monthly' }));
      } catch {
        /* ignore */
      }
      nav('/onboarding', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_TAKEN') setErrors({ email: err.message });
      else setErrors({ form: 'Something went wrong. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Start your free trial</h1>
      <p className="mt-2 text-slate-500">14 days free. No credit card required.</p>
      {plan && (
        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary-50 px-3 py-1.5 text-sm font-semibold text-primary-700">
          <Sparkles className="h-4 w-4" /> Selected plan: {plan.name} ({params.get('cycle') === 'yearly' ? 'yearly' : 'monthly'})
        </div>
      )}
      {errors.form && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{errors.form}</p>}
      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        <Field label="Full name" required error={errors.name}>
          <Input autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} invalid={!!errors.name} />
        </Field>
        <Field label="Work email" required error={errors.email && <>{errors.email} {errors.email.includes('exists') && <Link to="/login" className="underline">Log in instead</Link>}</>}>
          <Input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} invalid={!!errors.email} />
        </Field>
        <Field label="Company / store name" required error={errors.company}>
          <Input autoComplete="organization" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} invalid={!!errors.company} />
        </Field>
        <Field label="Password" required error={errors.password}>
          <PasswordInput autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} invalid={!!errors.password} />
          <PasswordStrength password={form.password} />
        </Field>
        <div>
          <Checkbox
            checked={form.terms}
            onChange={(e) => setForm({ ...form, terms: e.target.checked })}
            label={<>I agree to the <Link to="/terms" className="link">Terms of Service</Link> and <Link to="/privacy" className="link">Privacy Policy</Link></>}
          />
          {errors.terms && <p className="mt-1 text-xs font-medium text-rose-600">{errors.terms}</p>}
        </div>
        <Button type="submit" block size="lg" loading={loading}>Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">Already have an account? <Link to="/login" className="link">Log in</Link></p>
    </div>
  );
}
