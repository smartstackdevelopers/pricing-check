import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Wrench } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui';
import { notifyPlatformChanged } from '@/context/PlatformContext';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/lib/hooks';

/** Shown to customers while an admin has maintenance mode switched on. Re-checks status every 60 s. */
export default function Maintenance() {
  useDocumentTitle('Scheduled maintenance');
  const { logout } = useAuth();
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    const t = setInterval(notifyPlatformChanged, 60_000);
    return () => clearInterval(t);
  }, []);

  const check = () => {
    setChecking(true);
    notifyPlatformChanged();
    setTimeout(() => setChecking(false), 900);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="p-6"><Logo /></header>
      <main className="flex flex-1 items-center justify-center px-6 pb-16">
        <div className="max-w-lg text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600"><Wrench className="h-8 w-8" /></div>
          <h1 className="mt-6 text-3xl font-extrabold text-slate-900">We’ll be back shortly</h1>
          <p className="mt-3 text-slate-600">
            We’re doing scheduled maintenance to improve the platform. Your products, competitors and price history are safe, and monitoring resumes automatically when we’re done.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button icon={<RefreshCw className="h-4 w-4" />} loading={checking} onClick={check}>Check again</Button>
            <Button variant="outline" to="/contact">Contact support</Button>
          </div>
          <p className="mt-6 text-xs text-slate-500">This page checks automatically every minute. <Link to="/" onClick={logout} className="underline">Log out</Link></p>
        </div>
      </main>
    </div>
  );
}
