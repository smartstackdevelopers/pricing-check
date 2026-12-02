import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, Mail, MapPin, Send } from 'lucide-react';
import { Button, Field, Input, Select, Textarea } from '@/components/ui';
import { useDocumentTitle } from '@/lib/hooks';
import { publicApi } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { isEmail } from '@/lib/utils';
import { PageHero } from './shared';

const topics = ['Sales', 'Support', 'Enterprise', 'Billing', 'Partnership'];

export default function Contact() {
  useDocumentTitle('Contact us');
  const [params] = useSearchParams();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', company: '', topic: topics.includes(params.get('topic') ?? '') ? params.get('topic')! : '', message: '', website: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  const validate = () => {
    const e: Record<string, string> = {};
    if (form.name.trim().length < 2) e.name = 'Please enter your full name.';
    if (!isEmail(form.email)) e.email = 'Enter a valid email address.';
    if (!form.topic) e.topic = 'Choose a topic.';
    if (form.message.trim().length < 20) e.message = 'Message must be at least 20 characters.';
    if (form.message.length > 2000) e.message = 'Message must be under 2000 characters.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.website) return; // honeypot
    if (!validate()) return;
    setLoading(true);
    try {
      await publicApi.contact(form);
      setSent(true);
    } catch {
      toast.error('Could not send your message', 'Please try again in a moment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageHero eyebrow="Contact" title="Let’s talk pricing" subtitle="Questions about plans, enterprise needs or a supported website? We’re here to help." />
      <section className="container-page grid gap-10 py-16 lg:grid-cols-[1.5fr_1fr]">
        <div className="card p-6 sm:p-8">
          {sent ? (
            <div className="flex flex-col items-center py-12 text-center">
              <CheckCircle2 className="h-14 w-14 text-green-600" />
              <h2 className="mt-4 text-2xl font-bold">Message sent!</h2>
              <p className="mt-2 max-w-sm text-slate-500">Thanks {form.name.split(' ')[0]}. We reply within 24 hours to <b>{form.email}</b>.</p>
              <Button className="mt-6" variant="outline" onClick={() => { setSent(false); setForm({ ...form, message: '' }); }}>Send another message</Button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name" required error={errors.name}><Input value={form.name} onChange={set('name')} invalid={!!errors.name} autoComplete="name" /></Field>
              <Field label="Email" required error={errors.email}><Input type="email" value={form.email} onChange={set('email')} invalid={!!errors.email} autoComplete="email" /></Field>
              <Field label="Company"><Input value={form.company} onChange={set('company')} autoComplete="organization" /></Field>
              <Field label="Topic" required error={errors.topic}>
                <Select value={form.topic} onChange={set('topic')} invalid={!!errors.topic}>
                  <option value="">Select a topic</option>
                  {topics.map((t) => <option key={t}>{t}</option>)}
                </Select>
              </Field>
              <Field label="Message" required error={errors.message} hint={`${form.message.length}/2000`} className="sm:col-span-2">
                <Textarea rows={6} value={form.message} onChange={set('message')} invalid={!!errors.message} placeholder="Tell us about your store and what you need…" />
              </Field>
              <input type="text" name="website" value={form.website} onChange={set('website')} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />
              <div className="sm:col-span-2">
                <Button type="submit" size="lg" loading={loading} icon={<Send className="h-4 w-4" />}>Send message</Button>
              </div>
            </form>
          )}
        </div>
        <aside className="space-y-4">
          {[
            { icon: <Mail />, t: 'Email', d: 'support@smartstackdevelopers.com' },
            { icon: <Clock />, t: 'Response time', d: 'Within 24 hours, Monday–Friday' },
            { icon: <MapPin />, t: 'Office', d: 'Remote-first team, serving retailers worldwide' },
          ].map((c) => (
            <div key={c.t} className="card flex items-start gap-4 p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600 [&>svg]:h-5 [&>svg]:w-5">{c.icon}</span>
              <div>
                <p className="font-semibold text-slate-900">{c.t}</p>
                <p className="text-sm text-slate-500">{c.d}</p>
              </div>
            </div>
          ))}
          <div className="rounded-2xl bg-navy p-6 text-white">
            <p className="text-lg font-bold">Enterprise?</p>
            <p className="mt-1 text-sm text-slate-300">Hourly checks, custom site rules, API access and a dedicated success manager.</p>
            <Button className="mt-4" variant="accent" onClick={() => setForm({ ...form, topic: 'Enterprise' })}>Talk to sales</Button>
          </div>
        </aside>
      </section>
    </>
  );
}
