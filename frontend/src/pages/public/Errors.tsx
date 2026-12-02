import type { ReactNode } from 'react';
import { Compass, Lock } from 'lucide-react';
import { Button } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/lib/hooks';

function ErrorPage({ code, title, text, icon }: { code: string; title: string; text: string; icon: ReactNode }) {
  const { user } = useAuth();
  const home = user ? (user.role === 'CUSTOMER' ? '/app/dashboard' : '/admin/overview') : '/';
  useDocumentTitle(title);
  return (
    <section className="container-page flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">{icon}</span>
      <p className="mt-6 text-sm font-bold text-primary-600">{code}</p>
      <h1 className="mt-2 text-4xl font-extrabold">{title}</h1>
      <p className="mt-3 max-w-md text-slate-500">{text}</p>
      <div className="mt-8 flex gap-3">
        <Button to={home}>{user ? 'Back to dashboard' : 'Back to home'}</Button>
        <Button variant="outline" to="/contact">Contact support</Button>
      </div>
    </section>
  );
}

export const NotFound = () => <ErrorPage code="404" title="Page not found" text="The page you are looking for doesn’t exist or has been moved." icon={<Compass className="h-8 w-8" />} />;
export const Forbidden = () => <ErrorPage code="403" title="You don’t have access" text="Your role doesn’t allow access to this page. Ask your workspace owner if you need access." icon={<Lock className="h-8 w-8" />} />;
