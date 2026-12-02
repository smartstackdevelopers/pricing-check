import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Github, Linkedin, Menu, Twitter, X } from 'lucide-react';
import { CompanyBand, CompanyCredit, Logo } from '@/components/Logo';
import { Button, Input } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { publicApi } from '@/lib/api';
import { cn, isEmail, APP_NAME } from '@/lib/utils';

const links = [
  { to: '/features', label: 'Features' },
  { to: '/how-it-works', label: 'How it works' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/about', label: 'About' },
  { to: '/faq', label: 'FAQ' },
  { to: '/contact', label: 'Contact' },
];

export default function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', h);
    return () => window.removeEventListener('scroll', h);
  }, []);
  const home = user ? (user.role === 'CUSTOMER' ? '/app/dashboard' : '/admin/overview') : null;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className={cn('sticky top-0 z-40 border-b bg-white/90 backdrop-blur transition', scrolled ? 'border-slate-200 shadow-sm' : 'border-transparent')}>
        <div className="container-page flex h-16 items-center gap-6">
          <Logo />
          <nav className="ml-6 hidden items-center gap-1 lg:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => cn('rounded-lg px-3 py-2 text-sm font-medium transition', isActive ? 'text-primary-700' : 'text-slate-600 hover:text-slate-900')}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto hidden items-center gap-2 lg:flex">
            {home ? (
              <Button to={home}>Go to dashboard</Button>
            ) : (
              <>
                <Button variant="ghost" to="/login">Log in</Button>
                <Button to="/register">Start free trial</Button>
              </>
            )}
          </div>
          <button className="ml-auto rounded-lg p-2 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {open && (
          <div className="border-t border-slate-100 bg-white px-4 pb-4 lg:hidden">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className="block rounded-lg px-3 py-2.5 font-medium text-slate-700 hover:bg-slate-50">{l.label}</NavLink>
            ))}
            <div className="mt-3 grid grid-cols-2 gap-2">
              {home ? <Button to={home} className="col-span-2">Go to dashboard</Button> : <><Button variant="outline" to="/login">Log in</Button><Button to="/register">Start free trial</Button></>}
            </div>
          </div>
        )}
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function Footer() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const cols = [
    { title: 'Product', links: [['Features', '/features'], ['How it works', '/how-it-works'], ['Pricing', '/pricing'], ['FAQ', '/faq']] },
    { title: 'Company', links: [['About us', '/about'], ['Smart Stack Developers', '/smart-stack-developers'], ['Contact', '/contact'], ['Login', '/login'], ['Start free trial', '/register']] },
    { title: 'Legal', links: [['Terms of service', '/terms'], ['Privacy policy', '/privacy']] },
  ];
  return (
    <footer className="bg-navy text-slate-300">
      <div className="container-page grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo dark />
          <p className="mt-4 max-w-sm text-sm text-slate-400">Monitor competitor prices, analyze market trends and make smarter, data-driven pricing decisions.</p>
          <form
            className="mt-6 flex max-w-sm gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!isEmail(email)) return toast.error('Enter a valid email address');
              setLoading(true);
              await publicApi.newsletter(email);
              setLoading(false);
              setEmail('');
              toast.success('Subscribed!', 'You will receive our monthly pricing insights.');
            }}
          >
            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" className="!border-white/10 !bg-white/5 !text-white placeholder:!text-slate-500" aria-label="Email for newsletter" />
            <Button type="submit" loading={loading} variant="accent">Subscribe</Button>
          </form>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="text-sm font-semibold text-white">{c.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {c.links.map(([l, to]) => (
                <li key={to}><Link to={to!} className="text-slate-400 hover:text-white">{l}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container-page pb-10"><CompanyBand /></div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-3 py-5 text-xs text-slate-500 sm:flex-row">
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-4">
            <p>© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</p>
            <CompanyCredit dark />
          </div>
          <div className="flex gap-4">
            <a href="#" aria-label="Twitter" className="hover:text-white"><Twitter className="h-4 w-4" /></a>
            <a href="#" aria-label="LinkedIn" className="hover:text-white"><Linkedin className="h-4 w-4" /></a>
            <a href="#" aria-label="GitHub" className="hover:text-white"><Github className="h-4 w-4" /></a>
          </div>
        </div>
      </div>
    </footer>
  );
}
