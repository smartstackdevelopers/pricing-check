import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { Button, Field, Input } from '@/components/ui';
import { authApi } from '@/lib/api';
import { useDocumentTitle } from '@/lib/hooks';
import { isEmail } from '@/lib/utils';

export default function ForgotPassword() {
  useDocumentTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isEmail(email)) return setError('Enter a valid email address.');
    setError('');
    setLoading(true);
    await authApi.forgotPassword(email);
    setLoading(false);
    setSent(true);
  };

  if (sent)
    return (
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-50 text-green-600"><MailCheck className="h-7 w-7" /></span>
        <h1 className="mt-5 text-2xl font-extrabold">Check your inbox</h1>
        <p className="mt-2 text-slate-500">If an account exists for <b>{email}</b>, we sent a link to reset your password. The link is valid for 60 minutes.</p>
        <p className="mt-6 text-xs text-slate-400">Demo: open <Link className="link" to="/reset-password/demo-token">the reset page</Link> or <Link className="link" to="/reset-password/expired">an expired link</Link>.</p>
        <Button variant="outline" className="mt-6" to="/login" icon={<ArrowLeft className="h-4 w-4" />}>Back to login</Button>
      </div>
    );

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Forgot your password?</h1>
      <p className="mt-2 text-slate-500">Enter your email and we’ll send you a reset link.</p>
      <form onSubmit={submit} noValidate className="mt-8 space-y-5">
        <Field label="Email address" error={error}>
          <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!error} />
        </Field>
        <Button type="submit" block size="lg" loading={loading}>Send reset link</Button>
      </form>
      <Link to="/login" className="mt-6 flex items-center justify-center gap-1 text-sm text-slate-500 hover:text-slate-900"><ArrowLeft className="h-4 w-4" /> Back to login</Link>
    </div>
  );
}
