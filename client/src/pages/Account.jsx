import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ChevronRight, Heart, LogOut, MapPin, Package, Phone, ReceiptText, Smartphone } from 'lucide-react';
import { Button, Crumbs, Mark } from '../components/ui';
import { ProductImage } from '../components/product';
import { OrderSteps } from './OrderSuccess';
import { productById } from '../data/catalog';
import { SITE } from '../data/site';
import { useOrders, useWishlist } from '../store';
import { inr } from '../utils/format';

function Login({ onDone }) {
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState('phone');
  const [otp, setOtp] = useState(['', '', '', '']);
  const refs = useRef([]);
  useEffect(() => {
    if (step === 'otp') refs.current[0]?.focus();
  }, [step]);

  return (
    <div className="mx-auto max-w-md rounded-xl bg-white p-6 shadow-card lg:p-8">
      <Mark className="size-10" />
      <h1 className="mt-4 text-[26px] font-semibold">{step === 'phone' ? 'Login or sign up' : 'Verify your number'}</h1>
      <p className="mt-1 text-[13.5px] text-ink-500">
        {step === 'phone' ? 'Track orders, save addresses and reorder in one tap.' : <>Enter the 4-digit code sent to <b className="text-ink-900">+91 {phone}</b></>}
      </p>
      {step === 'phone' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (/^\d{10}$/.test(phone)) setStep('otp');
          }}
          className="mt-6"
        >
          <div className="flex h-12 items-center rounded-sm border border-sand-300 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
            <span className="flex h-full items-center gap-1.5 border-r border-sand-300 px-3 text-[14px] font-semibold text-ink-700"><Smartphone className="size-4" /> +91</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              inputMode="numeric"
              placeholder="Mobile number"
              aria-label="Mobile number"
              className="h-full min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none"
            />
          </div>
          <Button type="submit" size="lg" arrow className="mt-5 w-full" disabled={phone.length !== 10}>Send OTP</Button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (otp.join('').length === 4) onDone(phone);
          }}
          className="mt-6"
        >
          <div className="flex justify-between gap-3">
            {otp.map((d, i) => (
              <input
                key={i}
                ref={(el) => (refs.current[i] = el)}
                value={d}
                inputMode="numeric"
                maxLength={1}
                aria-label={`Digit ${i + 1}`}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(-1);
                  const next = [...otp];
                  next[i] = v;
                  setOtp(next);
                  if (v && i < 3) refs.current[i + 1]?.focus();
                }}
                onKeyDown={(e) => e.key === 'Backspace' && !otp[i] && i > 0 && refs.current[i - 1]?.focus()}
                className="tabular h-14 w-full rounded-md border border-sand-300 text-center text-[22px] font-bold outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              />
            ))}
          </div>
          <Button type="submit" size="lg" className="mt-5 w-full" disabled={otp.join('').length !== 4}>Verify & continue</Button>
          <button type="button" onClick={() => setStep('phone')} className="mt-3 w-full text-[12.5px] font-bold text-brand-700">Change number</button>
          <p className="mt-2 text-center text-[11.5px] text-ink-400">Demo: enter any 4 digits</p>
        </form>
      )}
    </div>
  );
}

export default function Account() {
  const [user, setUser] = useState(() => {
    try {
      return localStorage.getItem('tg-user');
    } catch {
      return null;
    }
  });
  const order = useOrders((s) => s.last);
  const wish = useWishlist((s) => s.ids.length);

  const login = (p) => {
    try {
      localStorage.setItem('tg-user', p);
    } catch {
      /* ignore */
    }
    setUser(p);
  };
  const logout = () => {
    try {
      localStorage.removeItem('tg-user');
    } catch {
      /* ignore */
    }
    setUser(null);
  };

  return (
    <div className="wrap pb-16 pt-5 lg:pt-8">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Account' }]} />
      {!user ? (
        <div className="pt-8"><Login onDone={login} /></div>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-[26px] font-semibold lg:text-[36px]">
                Hello <span className="font-script text-[1.2em] font-normal tracking-normal text-brand-500">there!</span>
              </h1>
              <p className="text-[13px] text-ink-500">+91 {user}</p>
            </div>
            <button type="button" onClick={logout} className="flex items-center gap-2 text-[13px] font-bold text-ink-500 hover:text-danger">
              <LogOut className="size-4" /> Log out
            </button>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <section className="rounded-lg bg-white p-5 shadow-card lg:p-6">
              <h2 className="flex items-center gap-2 text-[18px] font-semibold"><Package className="size-5" /> Recent order</h2>
              {order ? (
                <div className="mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-cream-50 p-3.5 text-[13px]">
                    <span>Order <b>#{order.id}</b></span>
                    <span className="text-ink-500">{new Date(order.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    <span className="tabular font-bold">{inr(order.total)}</span>
                  </div>
                  <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
                    {order.items.map((it) => (
                      <ProductImage key={`${it.id}-${it.option}`} product={productById[it.id]} className="size-16 shrink-0 rounded-md" imgClassName="p-1" />
                    ))}
                  </div>
                  <div className="mt-6"><OrderSteps /></div>
                </div>
              ) : (
                <div className="mt-4 rounded-md bg-cream-50 p-6 text-center">
                  <p className="text-ink-500">No orders yet.</p>
                  <Button to="/shop" size="sm" className="mt-4" arrow>Start shopping</Button>
                </div>
              )}
            </section>

            <section className="space-y-3">
              {[
                { to: '/wishlist', icon: Heart, t: 'Wishlist', s: `${wish} saved item${wish === 1 ? '' : 's'}` },
                { to: '/checkout', icon: MapPin, t: 'Saved addresses', s: 'Manage delivery locations' },
                { to: '/bulk', icon: Building2, t: 'Business account', s: 'GST details, credit terms' },
                { to: '/cart', icon: ReceiptText, t: 'Invoices', s: 'Download GST invoices' },
              ].map((x) => (
                <Link key={x.t} to={x.to} className="flex items-center gap-4 rounded-lg bg-white p-4 shadow-card transition hover:shadow-lift">
                  <span className="grid size-11 place-items-center rounded-full bg-brand-100 text-brand-800"><x.icon className="size-5" /></span>
                  <span className="flex-1 leading-tight">
                    <span className="block text-[14px] font-bold text-ink-900">{x.t}</span>
                    <span className="text-[12.5px] text-ink-500">{x.s}</span>
                  </span>
                  <ChevronRight className="size-4 text-ink-400" />
                </Link>
              ))}
              <a href={SITE.phoneLink} className="flex items-center gap-4 rounded-lg bg-brand-900 p-4 text-cream-50">
                <span className="grid size-11 place-items-center rounded-full bg-cream-50/10"><Phone className="size-5" /></span>
                <span className="leading-tight">
                  <span className="block text-[14px] font-bold">Need help?</span>
                  <span className="text-[12.5px] text-cream-50/70">{SITE.phone} · Mon–Sat, 9–7</span>
                </span>
              </a>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
