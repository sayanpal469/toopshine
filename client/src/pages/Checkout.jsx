import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Banknote, Building2, Check, CreditCard, Landmark, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import { Button, Crumbs, Field } from '../components/ui';
import { ProductImage } from '../components/product';
import { SummaryCard } from './Cart';
import { cartSummary, useCart, useOrders } from '../store';
import { inr } from '../utils/format';
import { SITE } from '../data/site';
import { publicApi } from '../lib/api';
import { openRazorpay } from '../lib/razorpay';

const PENDING_KEY = 'tg-pending-payment';
function loadPending() {
  try {
    const p = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null');
    return p && (!p.expiresAt || new Date(p.expiresAt) > new Date()) ? p : null;
  } catch {
    return null;
  }
}
function savePending(p) {
  try {
    if (p) sessionStorage.setItem(PENDING_KEY, JSON.stringify(p));
    else sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* private mode */
  }
}

const PAY = [
  { id: 'upi', label: 'UPI', sub: 'GPay, PhonePe, Paytm', icon: Smartphone },
  { id: 'card', label: 'Credit / Debit card', sub: 'Visa, Mastercard, RuPay', icon: CreditCard },
  { id: 'net', label: 'Net banking', sub: 'All major banks', icon: Landmark },
  { id: 'cod', label: 'Cash on delivery', sub: 'Up to ₹10,000', icon: Banknote },
];

function Step({ n, title, children }) {
  return (
    <section className="rounded-lg bg-white p-5 shadow-card lg:p-7">
      <h2 className="mb-5 flex items-center gap-3 text-[18px] font-semibold">
        <span className="grid size-7 place-items-center rounded-full bg-brand-900 text-[13px] font-bold text-cream-50">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function Checkout() {
  const lines = useCart((s) => s.lines);
  const clear = useCart((s) => s.clear);
  const place = useOrders((s) => s.place);
  const sum = useMemo(() => cartSummary(lines), [lines]);
  const navigate = useNavigate();
  const [gst, setGst] = useState(false);
  const methods = PAY.filter((p) => SITE.payments?.[p.id] ?? true);
  const [pay, setPay] = useState(methods[0]?.id ?? 'upi');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // an order already created on the server but not paid yet (popup closed / failed)
  const [pending, setPending] = useState(loadPending);

  if (!sum.lines.length && !busy && !pending) return <Navigate to="/cart" replace />;

  const finish = (order, phone) => {
    place({ id: order.id, date: order.createdAt, name: order.name, phone, city: order.city, pay: order.pay, payStatus: order.payStatus, total: order.total, count: order.count, items: order.items.map((l) => ({ id: l.id, qty: l.qty, option: l.option, total: l.total })) });
    savePending(null);
    clear();
    navigate('/order/success', { replace: true });
  };

  /** Razorpay popup → our server verifies → success. */
  const payOnline = async (order, razorpay, phone) => {
    const p = { orderId: order.id, phone, total: order.total, expiresAt: razorpay.expiresAt };
    savePending(p);
    setPending(p);
    try {
      const resp = await openRazorpay(razorpay);
      setBusy(true);
      const res = await publicApi('/payments/razorpay/verify', { method: 'POST', body: { orderId: order.id, phone, ...resp } });
      if (res.error) {
        // 202: Razorpay is still processing — the webhook will confirm it; don't ask them to pay twice
        setBusy(false);
        savePending(null);
        setPending(null);
        clear();
        setError('Your payment is processing. We’ll confirm your order by SMS shortly — please don’t pay again.');
        return;
      }
      finish(res.order, phone);
    } catch (err) {
      setBusy(false);
      if (err?.dismissed) setError('Payment not completed. Your order is saved — tap “Pay now” to try again.');
      else setError(err?.message || 'Payment could not be completed.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const retry = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await publicApi('/payments/razorpay/retry', { method: 'POST', body: { orderId: pending.orderId, phone: pending.phone } });
      setBusy(false);
      if (!res.razorpay) return finish(res.order, pending.phone); // already paid
      await payOnline(res.order, res.razorpay, pending.phone);
    } catch (err) {
      setBusy(false);
      setError(err.message);
      if (err.code === 'ORDER_CLOSED') {
        savePending(null);
        setPending(null);
      }
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (pending) return retry(); // never create a second order for the same cart
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    setBusy(true);
    try {
      // the server re-prices everything from its own database — totals here are only a preview
      const { order, razorpay } = await publicApi('/orders', {
        method: 'POST',
        body: {
          name: data.name,
          phone: data.phone,
          email: data.email ?? '',
          address: { line: data.address, landmark: data.landmark ?? '', pin: data.pin, city: data.city, state: data.state },
          company: gst ? (data.company ?? '') : '',
          gstin: gst ? String(data.gstin ?? '').toUpperCase() : '',
          pay,
          items: sum.lines.map((l) => ({ id: l.id, option: l.option ?? null, qty: l.qty })),
          website: data.website ?? '',
        },
      });
      setBusy(false);
      if (razorpay) return payOnline(order, razorpay, data.phone);
      finish(order, data.phone);
    } catch (err) {
      setError(err.message);
      setBusy(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const online = SITE.payments?.gateway === 'razorpay' && pay !== 'cod';

  return (
    <div className="wrap pb-16 pt-5 lg:pt-8">
      <Crumbs items={[{ label: 'Cart', to: '/cart' }, { label: 'Checkout' }]} />
      <h1 className="mt-2 flex items-center gap-3 text-[26px] font-semibold lg:text-[36px]">
        Secure checkout <Lock className="size-5 text-ink-400" />
      </h1>

      {error && (
        <div role="alert" className="mt-5 rounded-md border border-ruby-500/30 bg-ruby-100 px-4 py-3 text-[13.5px] font-semibold text-ruby-500">{error}</div>
      )}
      {pending && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-brand-200 bg-brand-50 px-4 py-3 text-[13.5px] text-brand-900">
          <span className="flex-1">
            Order <b>#{pending.orderId}</b> is waiting for payment of <b className="tabular">{inr(pending.total)}</b>
            {pending.expiresAt && <> · held until {new Date(pending.expiresAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</>}.
          </span>
          <Button type="button" size="sm" onClick={retry} disabled={busy}>
            {busy ? 'Opening…' : 'Pay now'}
          </Button>
          <button
            type="button"
            className="text-[12px] font-bold text-ink-500 underline"
            onClick={() => {
              savePending(null);
              setPending(null);
              setError('');
            }}
          >
            Start over
          </button>
        </div>
      )}
      <form onSubmit={submit} className="mt-6 grid gap-8 lg:grid-cols-[1fr_400px] lg:gap-12">
        {/* honeypot: hidden from people, bots fill it in */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        <div className="space-y-5">
          <Step n="1" title="Contact details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" name="name" required placeholder="Your name" autoComplete="name" />
              <Field label="Mobile number" name="phone" required placeholder="10-digit mobile" inputMode="numeric" pattern="[0-9]{10}" autoComplete="tel" />
              <Field label="Email" name="email" type="email" placeholder="For invoice & updates" autoComplete="email" className="sm:col-span-2" />
            </div>
          </Step>

          <Step n="2" title="Delivery address">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Address line" name="address" required placeholder="Building, street, area" className="sm:col-span-2" autoComplete="street-address" />
              <Field label="Landmark (optional)" name="landmark" placeholder="Near…" />
              <Field label="Pincode" name="pin" required inputMode="numeric" pattern="[0-9]{6}" placeholder="6 digits" autoComplete="postal-code" />
              <Field label="City" name="city" required placeholder="City" autoComplete="address-level2" />
              <Field label="State" name="state" required placeholder="State" autoComplete="address-level1" />
            </div>
            <label className="mt-5 flex cursor-pointer items-center gap-3 rounded-md border border-sand-200 bg-cream-50 p-3.5">
              <input type="checkbox" checked={gst} onChange={(e) => setGst(e.target.checked)} className="size-4 accent-brand-900" />
              <Building2 className="size-4 text-brand-700" />
              <span className="text-[13.5px] font-semibold text-ink-900">I need a GST invoice for my business</span>
            </label>
            {gst && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Company name" name="company" required placeholder="Registered business name" />
                <Field label="GSTIN" name="gstin" required placeholder="22AAAAA0000A1Z5" pattern="[0-9A-Za-z]{15}" hint="15-character GST number" />
              </div>
            )}
          </Step>

          <Step n="3" title="Payment">
            <div className="grid gap-3 sm:grid-cols-2">
              {methods.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPay(p.id)}
                  className={clsx('flex items-center gap-3 rounded-md border p-4 text-left transition', pay === p.id ? 'border-brand-900 bg-brand-50 ring-1 ring-brand-900' : 'border-sand-300 hover:border-ink-400')}
                >
                  <span className={clsx('grid size-10 shrink-0 place-items-center rounded-full', pay === p.id ? 'bg-brand-900 text-cream-50' : 'bg-cream-100 text-ink-700')}>
                    <p.icon className="size-5" strokeWidth={1.8} />
                  </span>
                  <span className="flex-1 leading-tight">
                    <span className="block text-[14px] font-bold text-ink-900">{p.label}</span>
                    <span className="text-[12px] text-ink-500">{p.id === 'cod' && SITE.codLimit ? `Up to ${inr(SITE.codLimit)}` : p.sub}</span>
                  </span>
                  {pay === p.id && <Check className="size-5 text-brand-900" />}
                </button>
              ))}
            </div>
            <p className="mt-4 flex items-center gap-2 text-[12px] text-ink-500"><ShieldCheck className="size-4 text-success" /> {SITE.payments?.gateway === 'razorpay' ? 'UPI, cards & net banking are processed securely by Razorpay. We never see your card details.' : 'Payments are encrypted and processed securely.'}</p>
          </Step>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <SummaryCard sum={sum}>
            <ul className="mt-5 max-h-64 space-y-3 overflow-y-auto border-t border-sand-200 pt-4">
              {sum.lines.map((l) => (
                <li key={l.key} className="flex items-center gap-3">
                  <span className="relative">
                    <ProductImage product={l.product} className="size-14 rounded-sm" imgClassName="p-1" />
                    <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-ink-900 px-1 text-[10px] font-bold text-cream-50">{l.qty}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-[13px] font-semibold text-ink-900">{l.product.name}</span>
                    {l.option && <span className="text-[11.5px] text-ink-500">{l.option}</span>}
                  </span>
                  <span className="tabular text-[13px] font-bold text-ink-900">{inr(l.total)}</span>
                </li>
              ))}
            </ul>
            <Button type="submit" size="lg" className="mt-5 w-full" disabled={busy}>
              {busy ? (online ? 'Confirming payment…' : 'Placing order…') : pending ? <>Pay now · {inr(pending.total)}</> : online ? <>Pay securely · {inr(sum.total)}</> : <>Place Order · {inr(sum.total)}</>}
            </Button>
            <p className="mt-3 text-center text-[11.5px] text-ink-400">
              By placing the order you agree to our <Link to="/bulk" className="underline">terms</Link>.
            </p>
          </SummaryCard>
        </aside>
      </form>
    </div>
  );
}
