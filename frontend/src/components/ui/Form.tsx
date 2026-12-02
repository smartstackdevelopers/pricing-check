import { forwardRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Eye, EyeOff, UploadCloud } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Field({ label, error, hint, required, children, className, htmlFor }: {
  label?: string; error?: ReactNode; hint?: ReactNode; required?: boolean; children: ReactNode; className?: string; htmlFor?: string;
}) {
  return (
    <div className={className}>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      {children}
      {error ? <p className="mt-1 text-xs font-medium text-rose-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  invalid?: boolean;
  prefix?: ReactNode;
  suffix?: ReactNode;
  icon?: ReactNode;
}
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ invalid, prefix, suffix, icon, className, ...rest }, ref) {
  if (!prefix && !suffix && !icon) return <input ref={ref} className={cn('input', invalid && 'input-error', className)} {...rest} />;
  return (
    <div className={cn('relative flex items-center', className)}>
      {icon && <span className="pointer-events-none absolute left-3 text-slate-400">{icon}</span>}
      {prefix && <span className="inline-flex h-[38px] items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-sm text-slate-500">{prefix}</span>}
      <input ref={ref} className={cn('input', invalid && 'input-error', icon && 'pl-9', prefix && 'rounded-l-none', suffix && 'rounded-r-none')} {...rest} />
      {suffix && <span className="inline-flex h-[38px] items-center rounded-r-lg border border-l-0 border-slate-300 bg-slate-50 px-3 text-sm text-slate-500">{suffix}</span>}
    </div>
  );
});

export function PasswordInput(props: InputProps) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? 'text' : 'password'} className={cn('pr-10', props.className)} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean; options?: { value: string; label: string }[] }>(
  function Select({ invalid, className, options, children, ...rest }, ref) {
    return (
      <select ref={ref} className={cn('input pr-8', invalid && 'input-error', className)} {...rest}>
        {options ? options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>) : children}
      </select>
    );
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(function Textarea(
  { invalid, className, ...rest },
  ref,
) {
  return <textarea ref={ref} className={cn('input min-h-[96px] resize-y', invalid && 'input-error', className)} {...rest} />;
});

export function Checkbox({ label, description, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label?: ReactNode; description?: string }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-2.5', className)}>
      <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-primary-600 accent-primary-600 focus:ring-primary-500" {...rest} />
      {(label || description) && (
        <span>
          {label && <span className="text-sm text-slate-700">{label}</span>}
          {description && <span className="block text-xs text-slate-500">{description}</span>}
        </span>
      )}
    </label>
  );
}

export function Switch({ checked, onChange, label, description, disabled }: {
  checked: boolean; onChange: (v: boolean) => void; label?: string; description?: string; disabled?: boolean;
}) {
  const btn = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50', checked ? 'bg-primary-600' : 'bg-slate-300')}
    >
      <span className={cn('inline-block h-5 w-5 transform rounded-full bg-white shadow transition', checked ? 'translate-x-5' : 'translate-x-0.5')} />
    </button>
  );
  if (!label) return btn;
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="font-medium text-slate-800">{label}</p>
        {description && <p className="text-xs text-slate-500">{description}</p>}
      </div>
      {btn}
    </div>
  );
}

export function RadioCards<T extends string>({ value, onChange, options, cols = 2 }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; description?: string }[]; cols?: number;
}) {
  return (
    <div className={cn('grid gap-2', cols === 2 ? 'sm:grid-cols-2' : cols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-4')}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn('rounded-lg border p-3 text-left transition', value === o.value ? 'border-primary-500 bg-primary-50 ring-1 ring-primary-500' : 'border-slate-200 hover:border-slate-300')}
        >
          <p className="font-semibold text-slate-900">{o.label}</p>
          {o.description && <p className="mt-0.5 text-xs text-slate-500">{o.description}</p>}
        </button>
      ))}
    </div>
  );
}

export function FileDrop({ accept, onFile, hint, maxMb = 5 }: { accept: string; onFile: (f: File) => void; hint?: string; maxMb?: number }) {
  const [drag, setDrag] = useState(false);
  const [err, setErr] = useState('');
  const handle = (f?: File) => {
    if (!f) return;
    if (f.size > maxMb * 1024 * 1024) return setErr(`File is larger than ${maxMb} MB.`);
    setErr('');
    onFile(f);
  };
  return (
    <div>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handle(e.dataTransfer.files[0]);
        }}
        className={cn('flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition', drag ? 'border-primary-500 bg-primary-50' : 'border-slate-300 hover:border-primary-400 hover:bg-slate-50')}
      >
        <UploadCloud className="h-9 w-9 text-primary-500" />
        <p className="mt-3 font-semibold text-slate-800">Drop your file here or <span className="text-primary-600">browse</span></p>
        <p className="mt-1 text-xs text-slate-500">{hint ?? `Max ${maxMb} MB`}</p>
        <input type="file" accept={accept} className="sr-only" onChange={(e) => handle(e.target.files?.[0])} />
      </label>
      {err && <p className="mt-1 text-xs font-medium text-rose-600">{err}</p>}
    </div>
  );
}
