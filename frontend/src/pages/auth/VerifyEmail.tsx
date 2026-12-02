import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui';
import { authApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDocumentTitle } from '@/lib/hooks';

export default function VerifyEmail() {
  useDocumentTitle('Verify email');
  const { token = '' } = useParams();
  const { user, update } = useAuth();
  const toast = useToast();
  const [state, setState] = useState<'loading' | 'ok' | 'expired'>('loading');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    authApi
      .verifyEmail(token)
      .then(() => {
        setState('ok');
        if (user) update({ emailVerified: true });
      })
      .catch(() => setState('expired'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (state === 'loading')
    return (
      <div className="text-center">
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary-600" />
        <h1 className="mt-5 text-2xl font-extrabold">Verifying your email…</h1>
      </div>
    );

  if (state === 'ok')
    return (
      <div className="text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-green-600" />
        <h1 className="mt-5 text-2xl font-extrabold">Email verified!</h1>
        <p className="mt-2 text-slate-500">Your account is ready. Price monitoring is now enabled.</p>
        <Button className="mt-6" to={user ? (user.onboarded ? '/app/dashboard' : '/onboarding') : '/login'}>{user ? 'Continue' : 'Log in'}</Button>
      </div>
    );

  return (
    <div className="text-center">
      <XCircle className="mx-auto h-14 w-14 text-rose-500" />
      <h1 className="mt-5 text-2xl font-extrabold">Verification link expired</h1>
      <p className="mt-2 text-slate-500">Request a new verification email to continue.</p>
      <Button
        className="mt-6"
        loading={resending}
        onClick={async () => {
          setResending(true);
          await authApi.resendVerification();
          setResending(false);
          toast.success('Verification email sent');
        }}
      >
        Resend email
      </Button>
    </div>
  );
}
