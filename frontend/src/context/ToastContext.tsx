import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

type Kind = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  kind: Kind;
  title: string;
  message?: string;
}
interface ToastCtx {
  toast: (kind: Kind, title: string, message?: string) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const Ctx = createContext<ToastCtx | null>(null);
let counter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const remove = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));
  const toast = useCallback((kind: Kind, title: string, message?: string) => {
    const id = ++counter;
    setToasts((t) => [...t.slice(-3), { id, kind, title, message }]);
    setTimeout(() => remove(id), kind === 'error' ? 6000 : 4000);
  }, []);
  const value: ToastCtx = {
    toast,
    success: (t, m) => toast('success', t, m),
    error: (t, m) => toast('error', t, m),
    info: (t, m) => toast('info', t, m),
  };
  const icons = { success: CheckCircle2, error: XCircle, info: Info };
  const colors = { success: 'text-green-600', error: 'text-rose-600', info: 'text-sky-600' };
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((t) => {
          const Icon = icons[t.kind];
          return (
            <div key={t.id} className="card flex animate-fade-in items-start gap-3 p-3.5 shadow-lg">
              <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', colors[t.kind])} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{t.title}</p>
                {t.message && <p className="mt-0.5 text-slate-500">{t.message}</p>}
              </div>
              <button onClick={() => remove(t.id)} className="text-slate-400 hover:text-slate-600" aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useToast must be used inside ToastProvider');
  return c;
}
