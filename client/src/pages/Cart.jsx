import { useMemo, useState } from 'react';
import { BadgePercent, ShieldCheck, ShoppingBag, Tag } from 'lucide-react';
import { Button, Crumbs, Empty, SectionHead, Social } from '../components/ui';
import { ProductRail } from '../components/product';
import { CartLine, FreeShippingMeter } from '../components/layout/Overlays';
import { TrustRow } from '../components/layout/Footer';
import { bestsellers } from '../data/catalog';
import { cartSummary, useCart, useUI } from '../store';
import { inr } from '../utils/format';

export function SummaryCard({ sum, children, coupon }) {
  return (
    <div className="rounded-lg bg-white p-5 shadow-card lg:p-6">
      <h2 className="text-[18px] font-semibold">Order summary</h2>
      <dl className="tabular mt-4 space-y-2.5 text-[13.5px]">
        <div className="flex justify-between"><dt className="text-ink-500">Items ({sum.count})</dt><dd className="text-ink-900">{inr(sum.mrpTotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-ink-500">Discount on MRP</dt><dd className="font-semibold text-leaf-700">−{inr(sum.mrpTotal - sum.subtotal - sum.bulkSavings)}</dd></div>
        {sum.bulkSavings > 0 && (
          <div className="flex justify-between"><dt className="flex items-center gap-1.5 text-ink-500"><BadgePercent className="size-3.5" /> Bulk discount</dt><dd className="font-semibold text-leaf-700">−{inr(sum.bulkSavings)}</dd></div>
        )}
        {coupon > 0 && (
          <div className="flex justify-between"><dt className="text-ink-500">Coupon</dt><dd className="font-semibold text-leaf-700">−{inr(coupon)}</dd></div>
        )}
        <div className="flex justify-between"><dt className="text-ink-500">Delivery</dt><dd className={sum.shipping ? 'text-ink-900' : 'font-semibold text-leaf-700'}>{sum.shipping ? inr(sum.shipping) : 'FREE'}</dd></div>
        <div className="flex justify-between border-t border-dashed border-sand-300 pt-3 text-[16px]">
          <dt className="font-bold text-ink-900">Total</dt>
          <dd className="font-extrabold text-ink-900">{inr(sum.total - (coupon || 0))}</dd>
        </div>
        <p className="text-[11.5px] text-ink-400">Includes GST of {inr(sum.gst)}</p>
      </dl>
      {sum.savings > 0 && (
        <p className="mt-4 rounded-md bg-leaf-100 px-3 py-2 text-center text-[12.5px] font-bold text-leaf-700">
          You’re saving {inr(sum.savings + (coupon || 0))} on this order 🎉
        </p>
      )}
      {children}
    </div>
  );
}

export default function Cart() {
  const lines = useCart((s) => s.lines);
  const openBulk = useUI((s) => s.openBulk);
  const sum = useMemo(() => cartSummary(lines), [lines]);
  const [code, setCode] = useState('');
  const [coupon, setCoupon] = useState(0);
  const [msg, setMsg] = useState('');

  if (!sum.lines.length) {
    return (
      <div className="wrap pb-16">
        <Empty icon={ShoppingBag} title="Your cart is empty" text="Add pro-grade wipers, mops and dusters — bulk discounts apply automatically." cta={<Button to="/shop" arrow>Start Shopping</Button>} />
        <SectionHead title="Trending Now" link="/shop" />
        <ProductRail products={bestsellers()} />
      </div>
    );
  }

  return (
    <div className="wrap pb-16 pt-5 lg:pt-8">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Cart' }]} />
      <h1 className="mt-2 text-[26px] font-semibold lg:text-[36px]">Your cart <span className="text-ink-300">({sum.count})</span></h1>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px] lg:gap-12">
        <div>
          <FreeShippingMeter remaining={sum.toFreeShipping} className="rounded-lg bg-white p-4 shadow-card" />
          <div className="mt-4 divide-y divide-sand-200 rounded-lg bg-white px-4 shadow-card lg:px-6">
            {sum.lines.map((l) => <CartLine key={l.key} line={l} />)}
          </div>
          <TrustRow className="mt-8 hidden lg:grid" />
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <SummaryCard sum={sum} coupon={coupon}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (code.trim().toUpperCase() === 'GENIX10') {
                  const off = Math.round(sum.subtotal * 0.1);
                  setCoupon(Math.min(off, 500));
                  setMsg('GENIX10 applied — 10% off (max ₹500)');
                } else {
                  setCoupon(0);
                  setMsg('That code isn’t valid. Try GENIX10');
                }
              }}
              className="mt-5 flex gap-2"
            >
              <div className="flex h-11 flex-1 items-center gap-2 rounded-sm border border-sand-300 px-3 focus-within:border-brand-500">
                <Tag className="size-4 text-ink-400" />
                <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Coupon code" aria-label="Coupon code" className="min-w-0 flex-1 bg-transparent text-[13px] uppercase outline-none placeholder:normal-case placeholder:text-ink-300" />
              </div>
              <button type="submit" className="h-11 rounded-sm bg-cream-100 px-4 text-[13px] font-bold text-ink-900 hover:bg-cream-200">Apply</button>
            </form>
            {msg && <p className={`mt-2 text-[12px] font-semibold ${coupon ? 'text-success' : 'text-danger'}`}>{msg}</p>}
            <Button to="/checkout" size="lg" arrow className="mt-5 w-full">Proceed to Checkout</Button>
            <button
              type="button"
              onClick={() => openBulk(sum.lines.map((l) => ({ id: l.id, option: l.option, qty: l.qty })))}
              className="mt-2.5 flex h-12 w-full items-center justify-center gap-2 rounded-md border border-[#25D366]/40 bg-[#25D366]/10 text-[13.5px] font-bold text-[#128C4B] transition hover:bg-[#25D366]/20"
            >
              <Social.WhatsApp className="size-5" /> Send cart as bulk enquiry
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11.5px] text-ink-400"><ShieldCheck className="size-3.5" /> Secure checkout · UPI · Cards · COD</p>
          </SummaryCard>
        </aside>
      </div>
    </div>
  );
}
