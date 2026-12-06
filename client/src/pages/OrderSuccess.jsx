import { Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Package, Truck } from 'lucide-react';
import { Button, EASE } from '../components/ui';
import { ProductImage } from '../components/product';
import { productById } from '../data/catalog';
import { useOrders } from '../store';
import { inr } from '../utils/format';

const STEPS = [
  { t: 'Order placed', d: 'Just now', done: true },
  { t: 'Packed & quality checked', d: 'Within 24 hours' },
  { t: 'Shipped', d: 'Tracking via SMS' },
  { t: 'Delivered', d: 'In 1–5 working days' },
];

export function OrderSteps({ steps = STEPS }) {
  return (
    <ol className="space-y-4">
      {steps.map((s, i) => (
        <li key={s.t} className="flex gap-3">
          <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${s.done ? 'bg-leaf-500 text-white' : 'border border-sand-300 text-ink-400'}`}>
            {s.done ? <Check className="size-3.5" /> : i + 1}
          </span>
          <span className="leading-tight">
            <span className="block text-[13.5px] font-semibold text-ink-900">{s.t}</span>
            <span className="text-[12px] text-ink-500">{s.d}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function OrderSuccess() {
  const o = useOrders((s) => s.last);
  if (!o) return <Navigate to="/" replace />;
  const first = o.name ? `, ${o.name.split(' ')[0]}` : '';
  return (
    <div className="wrap max-w-3xl pb-16 pt-10 lg:pt-16">
      <div className="text-center">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', damping: 12, stiffness: 200 }}
          className="mx-auto grid size-20 place-items-center rounded-full bg-leaf-500 text-white shadow-float"
        >
          <Check className="size-10" strokeWidth={3} />
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, ease: EASE }}>
          <p className="mt-6 font-script text-[34px] text-brand-500">Thank you{first}!</p>
          <h1 className="text-[26px] font-semibold lg:text-[34px]">Your order is confirmed</h1>
          <p className="mt-2 text-ink-500">
            Order <b className="text-ink-900">#{o.id}</b> · {o.count} items · {inr(o.total)}
          </p>
          <p className="mt-1 text-[13px] font-semibold text-ink-500">
            {o.payStatus === 'Paid' ? '✓ Payment received' : o.pay === 'cod' ? 'Pay in cash when it arrives' : 'Payment pending — we’ll confirm it shortly'}
          </p>
        </motion.div>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <div className="rounded-lg bg-white p-5 shadow-card">
          <p className="mb-4 flex items-center gap-2 font-bold text-ink-900"><Truck className="size-4" /> What happens next</p>
          <OrderSteps />
        </div>
        <div className="rounded-lg bg-white p-5 shadow-card">
          <p className="mb-4 flex items-center gap-2 font-bold text-ink-900"><Package className="size-4" /> Items</p>
          <ul className="max-h-60 space-y-3 overflow-y-auto">
            {o.items.map((it) => {
              const p = productById[it.id];
              return (
                <li key={`${it.id}-${it.option}`} className="flex items-center gap-3">
                  <ProductImage product={p} className="size-12 shrink-0 rounded-sm" imgClassName="p-1" />
                  <span className="line-clamp-1 flex-1 text-[13px] text-ink-700">{it.qty} × {p.name}</span>
                  <span className="tabular text-[13px] font-bold">{inr(it.total)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Button to="/shop" arrow>Continue Shopping</Button>
        <Button to="/account" variant="secondary">Track Order</Button>
      </div>
    </div>
  );
}
