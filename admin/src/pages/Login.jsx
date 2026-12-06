import { motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button, EASE } from '@/components/ui';
import logoUrl from '@/assets/toopshine-logo.webp';
import { request } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast, useAuth } from '@/store/ui';

export default function Login() {
  const { token, signIn } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState(null); // 2FA step
  const [code, setCode] = useState('');

  if (token) return <Navigate to={from} replace />;

  const done = (res) => {
    signIn(res.token, res.admin);
    setPassword('');
    toast(`Welcome back, ${res.admin.name.split(' ')[0]} 👋`);
    nav(from, { replace: true });
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (ticket) {
        done(await request('/auth/2fa', { method: 'POST', body: { ticket, code }, auth: false }));
      } else {
        const res = await request('/auth/login', { method: 'POST', body: { email: email.trim(), password }, auth: false });
        if (res.twoFactor) {
          setTicket(res.ticket);
          setBusy(false);
          return;
        }
        done(res);
      }
    } catch (err) {
      if (err.code === 'INVALID_TOKEN') {
        setTicket(null);
        setCode('');
      }
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* brand panel */}
      <div className="relative hidden overflow-hidden bg-[#0b2a4a] lg:block">
        <motion.img
          src="/images/hc-team.jpg"
          alt=""
          initial={{ scale: 1.08, opacity: 0 }}
          animate={{ scale: 1, opacity: 0.35 }}
          transition={{ duration: 1.6, ease: EASE }}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-br from-[#0b2a4a] via-[#0b2a4a]/85 to-[#103e6b]/70" />
        {/* floating diamonds */}
        {[
          ['#1d78c8', 'top-[12%] right-[14%]', 120, 0],
          ['#e0262d', 'top-[44%] right-[7%]', 64, 0.4],
          ['#7cb53b', 'bottom-[14%] right-[20%]', 92, 0.8],
        ].map(([c, pos, s, d]) => (
          <motion.span
            key={c}
            className={cn('absolute rounded-2xl', pos)}
            style={{ width: s, height: s, background: c, rotate: 45 }}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 0.9, scale: 1, y: [0, -10, 0] }}
            transition={{ opacity: { delay: d, duration: 0.8 }, scale: { delay: d, duration: 0.8 }, y: { delay: d + 0.8, duration: 6, repeat: Infinity, ease: 'easeInOut' } }}
          />
        ))}
        <div className="relative flex h-full flex-col justify-between p-12 text-[#f8f7f3]">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-white px-3 py-2 shadow-lg">
              <img src={logoUrl} alt="Toopshine" width="517" height="180" className="h-12 w-auto" draggable="false" />
            </span>
            <p className="text-[0.62rem] font-bold tracking-[0.36em] text-[#f8f7f3]/60 uppercase">Admin console</p>
          </div>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.7, ease: EASE }} className="max-w-md">
            <p className="text-xs font-bold tracking-[0.26em] text-[#7cb53b] uppercase">Admin console</p>
            <h1 className="mt-3 text-[2.6rem] leading-[1.08] font-semibold text-white">
              Run the whole store
              <br />
              from one place.
            </h1>
            <p className="mt-4 text-[0.95rem] leading-relaxed text-[#f8f7f3]/70">Orders, bulk quotes, stock, pricing and the storefront — all in sync with teamgenix.in.</p>
            <div className="mt-8 grid grid-cols-3 gap-3">
              {[
                ['91', 'Products'],
                ['7', 'Categories'],
                ['24×7', 'Live sync'],
              ].map(([v, l]) => (
                <div key={l} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur">
                  <p className="font-display text-xl font-semibold text-white">{v}</p>
                  <p className="text-xs text-[#f8f7f3]/60">{l}</p>
                </div>
              ))}
            </div>
          </motion.div>
          <p className="text-xs text-[#f8f7f3]/40">© {new Date().getFullYear()} TeamGenix Facility Services</p>
        </div>
      </div>

      {/* form */}
      <div className="flex items-center justify-center p-6">
        <motion.form initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} onSubmit={submit} className="w-full max-w-sm">
          <img src={logoUrl} alt="Toopshine" width="517" height="180" className="h-12 w-auto lg:hidden" draggable="false" />
          <h2 className="mt-4 text-[1.9rem] font-semibold lg:mt-0">{ticket ? 'Two-step check' : 'Sign in'}</h2>
          <p className="mt-1 text-sm text-ink-muted">{ticket ? 'Enter the 6-digit code from your authenticator app.' : 'Use your TeamGenix admin account.'}</p>

          {ticket ? (
            <label className="mt-8 block">
              <span className="mb-1.5 block text-[0.8rem] font-semibold">Authentication code</span>
              <span className="flex h-12 items-center gap-2.5 rounded-xl border border-border bg-surface px-3 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10">
                <KeyRound className="h-4 w-4 text-ink-muted" />
                <input
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="tabular h-full flex-1 bg-transparent text-lg font-bold tracking-[0.4em] outline-none"
                  placeholder="000000"
                />
              </span>
              <button type="button" onClick={() => (setTicket(null), setCode(''), setError(''))} className="mt-2 text-xs font-semibold text-accent">
                ← Use a different account
              </button>
            </label>
          ) : (
          <>
          <label className="mt-8 block">
            <span className="mb-1.5 block text-[0.8rem] font-semibold">Email</span>
            <span className="flex h-11 items-center gap-2.5 rounded-xl border border-border bg-surface px-3 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10">
              <Mail className="h-4 w-4 text-ink-muted" />
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" className="h-full flex-1 bg-transparent text-sm outline-none" />
            </span>
          </label>
          <label className="mt-4 block">
            <span className="mb-1.5 flex items-center justify-between text-[0.8rem] font-semibold">
              Password
              <button type="button" onClick={() => toast('Ask the store owner to reset it from the server (npm run create-admin).', 'info')} className="text-xs font-semibold text-accent">
                Forgot?
              </button>
            </span>
            <span className={cn('flex h-11 items-center gap-2.5 rounded-xl border bg-surface px-3 transition focus-within:ring-4', error ? 'border-danger focus-within:ring-danger/10' : 'border-border focus-within:border-accent focus-within:ring-accent/10')}>
              <Lock className="h-4 w-4 text-ink-muted" />
              <input type={show ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="h-full flex-1 bg-transparent text-sm outline-none" />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="text-ink-muted hover:text-ink">
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
          </label>
          </>
          )}
          {error && (
            <motion.p initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: [0, -6, 6, -3, 0] }} className="mt-2 text-xs font-semibold text-danger">
              {error}
            </motion.p>
          )}

          <Button type="submit" size="lg" disabled={busy || (ticket && code.length !== 6)} className="group mt-6 w-full">
            {busy ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> {ticket ? 'Checking…' : 'Signing in…'}
              </>
            ) : (
              <>
                {ticket ? 'Verify' : 'Sign in'} <ArrowRight className="transition group-hover:translate-x-0.5" />
              </>
            )}
          </Button>

          <p className="mt-6 flex items-start gap-2 text-xs text-ink-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            Repeated wrong passwords lock the account for a while. Turn on two-step sign-in under Settings → My account.
          </p>
        </motion.form>
      </div>
    </div>
  );
}
