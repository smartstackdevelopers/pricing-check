import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Button, Field, PasswordInput } from '@/components/ui';
import { ApiError, authApi } from '@/lib/api';
import { useDocumentTitle } from '@/lib/hooks';
import { useToast } from '@/context/ToastContext';
import { PasswordStrength, passwordRules } from './Register';

export default function ResetPassword() {
  useDocumentTitle('Reset password');
  const { token = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [expired, setExpired] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!passwordRules(pw).every((r) => r.ok)) er.pw = 'Password does not meet the requirements.';
    if (pw !== confirm) er.confirm = 'Passwords do not match.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setLoading(true);
    try {
      await authApi.resetPassword(token, pw);
      toast.success('Password updated', 'All other sessions were signed out. Please log in.');
      nav('/login', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'TOKEN_EXPIRED') setExpired(true);
    } finally {
      setLoading(false);
    }
  };

  if (expired)
    return (
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600"><AlertTriangle className="h-7 w-7" /></span>
        <h1 className="mt-5 text-2xl font-extrabold">This link has expired</h1>
        <p className="mt-2 text-slate-500">Reset links are valid for 60 minutes and can be used once.</p>
        <Button className="mt-6" to="/forgot-password">Send a new link</Button>
      </div>
    );

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Set a new password</h1>
      <p className="mt-2 text-slate-500">Choose a strong password you don’t use anywhere else.</p>
      <form onSubmit={submit} noValidate className="mt-8 space-y-5">
        <Field label="New password" required error={errors.pw}>
          <PasswordInput autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} invalid={!!errors.pw} />
          <PasswordStrength password={pw} />
        </Field>
        <Field label="Confirm password" required error={errors.confirm}>
          <PasswordInput autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} invalid={!!errors.confirm} />
        </Field>
        <Button type="submit" block size="lg" loading={loading}>Update password</Button>
      </form>
      <p className="mt-6 text-center text-sm"><Link to="/login" className="link">Back to login</Link></p>
    </div>
  );
}
