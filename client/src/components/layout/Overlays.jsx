import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import {
  ArrowRight, BadgePercent, ChevronRight, Heart, House, LayoutGrid, Phone, Search, ShoppingBag, Trash2, Truck, UserRound, X,
} from 'lucide-react';
import { Button, EASE, Logo, QtyStepper, Social } from '../ui';
import { ProductImage } from '../product';
import { CATEGORIES, PRODUCTS, categoryById } from '../../data/catalog';
import { NAV, SITE, waLink } from '../../data/site';
import { cartSummary, useCart, useToasts, useUI, useWishlist } from '../../store';
import { inr } from '../../utils/format';

/* ---------- Generic side drawer / bottom sheet ---------- */
export function Drawer({ open, onClose, side = 'right', title, children, footer, className }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const variants = {
    right: { initial: { x: '100%' }, animate: { x: 0 }, exit: { x: '100%' } },
    left: { initial: { x: '-100%' }, animate: { x: 0 }, exit: { x: '-100%' } },
    bottom: { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' } },
  }[side];

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div
            className="absolute inset-0 bg-ink-900/40 backdrop-blur-[4px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            {...variants}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            drag={side === 'bottom' ? 'y' : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => info.offset.y > 120 && onClose()}
            className={clsx(
              'absolute flex flex-col bg-cream-50 shadow-float',
              side === 'right' && 'inset-y-0 right-0 w-full max-w-[440px]',
              side === 'left' && 'inset-y-0 left-0 w-[86%] max-w-[360px]',
              side === 'bottom' && 'inset-x-0 bottom-0 max-h-[88vh] rounded-t-xl',
              className,
            )}
          >
            {side === 'bottom' && <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-sand-300" />}
            {title && (
              <div className="flex shrink-0 items-center justify-between border-b border-sand-200 px-5 py-4">
                <h2 className="text-[18px] font-semibold">{title}</h2>
                <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full hover:bg-ink-900/5">
                  <X className="size-5" />
                </button>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
            {footer && <div className="pb-safe shrink-0 border-t border-sand-200 bg-white">{footer}</div>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Cart line (shared by drawer + cart page) ---------- */
export function CartLine({ line, compact }) {
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const p = line.product;
  return (
    <div className="flex gap-3.5 py-4">
      <Link to={`/product/${p.id}`} className="shrink-0">
        <ProductImage product={p} className={clsx('rounded-md', compact ? 'h-24 w-20' : 'h-28 w-24 lg:h-32 lg:w-28')} imgClassName="p-1.5" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to={`/product/${p.id}`} className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-ink-900">{p.name}</Link>
            <p className="mt-0.5 text-[11.5px] text-ink-500">
              {p.code}
              {line.option && <> · {p.option.label}: {line.option}</>}
            </p>
          </div>
          <button type="button" aria-label="Remove item" onClick={() => remove(line.key)} className="-mr-1 grid size-8 shrink-0 place-items-center rounded-full text-ink-400 hover:bg-ink-900/5 hover:text-danger">
            <Trash2 className="size-4" />
          </button>
        </div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <QtyStepper size="sm" value={line.qty} onChange={(q) => setQty(line.key, q)} />
          <div className="tabular text-right">
            <p className="text-[15px] font-extrabold text-ink-900">{inr(line.total)}</p>
            <p className="text-[11px] text-ink-400">
              {inr(line.unit)}/{p.unit}
              {line.tier.off > 0 && <span className="ml-1 font-bold text-leaf-700">−{line.tier.off}% bulk</span>}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FreeShippingMeter({ remaining, className }) {
  const pct = Math.min(100, ((SITE.freeShippingAbove - remaining) / SITE.freeShippingAbove) * 100);
  return (
    <div className={className}>
      <p className="mb-2 flex items-center gap-2 text-[12.5px] text-ink-700">
        <Truck className="size-4 text-brand-700" />
        {remaining > 0 ? (
          <span>Add <b className="text-ink-900">{inr(remaining)}</b> more for <b className="text-ink-900">free delivery</b></span>
        ) : (
          <span className="font-bold text-success">You’ve unlocked free delivery!</span>
        )}
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-sand-200">
        <motion.div className="h-full rounded-full bg-leaf-500" initial={false} animate={{ width: `${pct}%` }} transition={{ duration: 0.5, ease: EASE }} />
      </div>
    </div>
  );
}

function CartDrawer() {
  const open = useUI((s) => s.cartOpen);
  const close = useUI((s) => s.closeCart);
  const lines = useCart((s) => s.lines);
  const sum = useMemo(() => cartSummary(lines), [lines]);
  const navigate = useNavigate();
  const go = (to) => {
    close();
    navigate(to);
  };

  return (
    <Drawer
      open={open}
      onClose={close}
      title={`Your Cart${sum.count ? ` (${sum.count})` : ''}`}
      footer={
        sum.lines.length > 0 && (
          <div className="space-y-3 p-5">
            <div className="flex items-center justify-between text-[13px] text-ink-500">
              <span>You save</span>
              <span className="tabular font-bold text-leaf-700">{inr(sum.savings)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-ink-900">Subtotal <span className="text-[11px] font-normal text-ink-400">(incl. GST)</span></span>
              <span className="tabular text-[20px] font-extrabold text-ink-900">{inr(sum.subtotal)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" onClick={() => go('/cart')}>View Cart</Button>
              <Button onClick={() => go('/checkout')} arrow>Checkout</Button>
            </div>
          </div>
        )
      }
    >
      {sum.lines.length === 0 ? (
        <div className="flex flex-col items-center px-8 py-16 text-center">
          <div className="mb-5 grid size-20 place-items-center rounded-full bg-brand-100 text-brand-800">
            <ShoppingBag className="size-8" strokeWidth={1.5} />
          </div>
          <h3 className="text-[20px] font-semibold">Your cart is empty</h3>
          <p className="mt-2 text-ink-500">Stock up on pro-grade cleaning tools — bulk discounts apply automatically.</p>
          <Button className="mt-6" onClick={() => go('/shop')} arrow>Start Shopping</Button>
        </div>
      ) : (
        <div className="px-5">
          <FreeShippingMeter remaining={sum.toFreeShipping} className="mt-4 rounded-md bg-white p-3.5 shadow-card" />
          <div className="divide-y divide-sand-200">
            {sum.lines.map((l) => <CartLine key={l.key} line={l} compact />)}
          </div>
          <div className="mb-5 flex items-start gap-2.5 rounded-md bg-brand-100 p-3.5 text-[12.5px] text-brand-900">
            <BadgePercent className="mt-0.5 size-4 shrink-0" />
            <span>Buy 12+ of any item for 5% off, 50+ for 10%, 100+ for 15% — applied automatically.</span>
          </div>
        </div>
      )}
    </Drawer>
  );
}

/* ---------- Search overlay ---------- */
const POPULAR = ['Microfiber dry mop', 'Floor wiper', 'Wet mop', 'Caution board', 'Toilet brush', 'Telescopic rod'];

function SearchOverlay() {
  const open = useUI((s) => s.searchOpen);
  const close = useUI((s) => s.closeSearch);
  const [q, setQ] = useState('');
  const input = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setQ('');
      setTimeout(() => input.current?.focus(), 60);
      const onKey = (e) => e.key === 'Escape' && close();
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
  }, [open, close]);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    const words = t.split(/\s+/);
    return PRODUCTS.filter((p) => {
      const hay = `${p.name} ${p.desc} ${p.code} ${categoryById[p.category].name}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    }).slice(0, 8);
  }, [q]);

  const submit = (term) => {
    close();
    navigate(`/shop?q=${encodeURIComponent(term)}`);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Search">
          <motion.div className="absolute inset-0 bg-ink-900/40 backdrop-blur-[4px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <motion.div
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -24, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="relative max-h-[92vh] overflow-y-auto bg-cream-50 shadow-float"
          >
            <div className="wrap py-4 lg:py-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (q.trim()) submit(q.trim());
                }}
                className="flex items-center gap-3"
              >
                <div className="flex h-12 flex-1 items-center gap-3 rounded-full border border-sand-300 bg-white px-4 focus-within:border-brand-500 lg:h-14">
                  <Search className="size-5 text-ink-500" />
                  <input
                    ref={input}
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search by product, size or code (e.g. TG-022)"
                    className="h-full flex-1 bg-transparent text-[15px] text-ink-900 outline-none placeholder:text-ink-300"
                  />
                  {q && (
                    <button type="button" onClick={() => setQ('')} aria-label="Clear" className="text-ink-400 hover:text-ink-900">
                      <X className="size-4" />
                    </button>
                  )}
                </div>
                <button type="button" onClick={close} className="text-[13px] font-bold text-ink-700 hover:text-ink-900">Cancel</button>
              </form>

              {!q ? (
                <div className="py-6">
                  <p className="eyebrow mb-3 text-ink-400">Popular searches</p>
                  <div className="flex flex-wrap gap-2">
                    {POPULAR.map((t) => (
                      <button key={t} type="button" onClick={() => setQ(t)} className="rounded-full border border-sand-300 bg-white px-3.5 py-2 text-[13px] font-semibold text-ink-700 hover:border-ink-900">
                        {t}
                      </button>
                    ))}
                  </div>
                  <p className="eyebrow mb-3 mt-7 text-ink-400">Categories</p>
                  <div className="no-scrollbar -mx-3 flex gap-4 overflow-x-auto px-4">
                    {CATEGORIES.map((c) => (
                      <Link key={c.id} to={`/shop?cat=${c.id}`} onClick={close} className="flex w-20 shrink-0 flex-col items-center gap-2 text-center">
                        <span className="grid size-16 place-items-center overflow-hidden rounded-full" style={{ background: c.tint }}>
                          <img src={c.image} alt="" className="size-full scale-110 object-cover" />
                        </span>
                        <span className="text-[12px] font-semibold text-ink-700">{c.short}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : results.length === 0 ? (
                <p className="py-10 text-center text-ink-500">No products match “{q}”. Try “mop” or “wiper”.</p>
              ) : (
                <div className="py-4">
                  <ul className="grid gap-1 lg:grid-cols-2 lg:gap-x-6">
                    {results.map((p) => (
                      <li key={p.id}>
                        <Link to={`/product/${p.id}`} onClick={close} className="flex items-center gap-3.5 rounded-md p-2 hover:bg-white">
                          <ProductImage product={p} className="size-14 shrink-0 rounded-sm" imgClassName="p-1" />
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-1 text-[14px] font-semibold text-ink-900">{p.name}</span>
                            <span className="line-clamp-1 text-[12px] text-ink-500">{p.code} · {categoryById[p.category].short}</span>
                          </span>
                          <span className="tabular text-[14px] font-extrabold text-ink-900">{inr(p.price)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => submit(q.trim())} className="mt-3 flex items-center gap-1.5 text-[13px] font-bold text-brand-700">
                    See all results for “{q}” <ArrowRight className="size-3.5" />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Mobile menu ---------- */
function MobileMenu() {
  const open = useUI((s) => s.menuOpen);
  const setMenu = useUI((s) => s.setMenu);
  const close = () => setMenu(false);
  return (
    <Drawer open={open} onClose={close} side="left">
      <div className="flex items-center justify-between border-b border-sand-200 px-5 py-4">
        <Logo size="sm" />
        <button type="button" onClick={close} aria-label="Close menu" className="grid size-9 place-items-center rounded-full hover:bg-ink-900/5">
          <X className="size-5" />
        </button>
      </div>
      <nav className="px-5 py-4">
        {NAV.filter((n) => !n.mega).map((n) => (
          <Link key={n.label} to={n.to} onClick={close} className="flex items-center justify-between border-b border-sand-200 py-3.5 text-[15px] font-semibold text-ink-900">
            {n.label} <ChevronRight className="size-4 text-ink-400" />
          </Link>
        ))}
        <p className="eyebrow mb-3 mt-6 text-ink-400">Shop by category</p>
        <div className="grid grid-cols-2 gap-2.5">
          {CATEGORIES.map((c) => (
            <Link key={c.id} to={`/shop?cat=${c.id}`} onClick={close} className="flex items-center gap-2.5 rounded-md bg-white p-2 shadow-card">
              <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full" style={{ background: c.tint }}>
                <img src={c.image} alt="" className="size-full scale-110 object-cover" />
              </span>
              <span className="text-[12.5px] font-semibold leading-tight text-ink-900">{c.short}</span>
            </Link>
          ))}
        </div>
        <div className="mt-6 space-y-3 rounded-lg bg-brand-900 p-4 text-cream-50">
          <p className="font-display text-[16px] font-semibold text-cream-50">Need help ordering?</p>
          <a href={SITE.phoneLink} className="flex items-center gap-2 text-[13px]"><Phone className="size-4" /> {SITE.phone}</a>
          <a href={waLink('Hi Toopshine, I need help with an order.')} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-[13px]">
            <Social.WhatsApp className="size-4" /> Chat on WhatsApp
          </a>
        </div>
      </nav>
    </Drawer>
  );
}

/* ---------- Bottom nav (mobile) ---------- */
function BottomNav() {
  const count = useCart((s) => s.lines.reduce((a, l) => a + l.qty, 0));
  const wish = useWishlist((s) => s.ids.length);
  const openCart = useUI((s) => s.openCart);
  const { pathname } = useLocation();
  const items = [
    { to: '/', label: 'Home', icon: House, end: true },
    { to: '/shop', label: 'Shop', icon: LayoutGrid },
    { to: '/wishlist', label: 'Wishlist', icon: Heart, badge: wish },
    { label: 'Cart', icon: ShoppingBag, badge: count, onClick: openCart },
    { to: '/account', label: 'Account', icon: UserRound },
  ];
  if (pathname.startsWith('/product/') || pathname === '/checkout') return null;
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-sand-200 bg-white/95 backdrop-blur lg:hidden" aria-label="Bottom">
      <div className="grid h-16 grid-cols-5">
        {items.map((it) => {
          const Icon = it.icon;
          const content = (active) => (
            <>
              <span className="relative">
                <Icon className="size-[22px]" strokeWidth={active ? 2.2 : 1.8} />
                {it.badge > 0 && (
                  <span className="tabular absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ruby-500 px-1 text-[9px] font-bold text-white">{it.badge}</span>
                )}
              </span>
              <span className="text-[10px] font-semibold">{it.label}</span>
              {active && <motion.span layoutId="bn-dot" className="absolute top-0 h-0.5 w-8 rounded-full bg-brand-900" />}
            </>
          );
          const base = 'relative flex flex-col items-center justify-center gap-1';
          return it.onClick ? (
            <button key={it.label} type="button" onClick={it.onClick} className={clsx(base, 'text-ink-500')}>{content(false)}</button>
          ) : (
            <NavLink key={it.label} to={it.to} end={it.end} className={({ isActive }) => clsx(base, isActive ? 'text-brand-900' : 'text-ink-500')}>
              {({ isActive }) => content(isActive)}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

/* ---------- Toasts ---------- */
function Toaster() {
  const items = useToasts((s) => s.items);
  const dismiss = useToasts((s) => s.dismiss);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:right-6 lg:left-auto lg:items-end">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="pointer-events-auto flex max-w-sm items-center gap-4 rounded-md bg-ink-900 px-4 py-3 text-[13px] text-cream-50 shadow-float"
          >
            <span className="line-clamp-2">{t.message}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action.onClick();
                  dismiss(t.id);
                }}
                className="shrink-0 font-bold text-leaf-500 hover:underline"
              >
                {t.action.label}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Floating WhatsApp (desktop) ---------- */
function FloatingWhatsApp() {
  return (
    <a
      href={waLink('Hi Toopshine, I have a question about your products.')}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-6 left-6 z-40 hidden size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-float transition-transform hover:scale-105 lg:grid"
    >
      <Social.WhatsApp className="size-7" />
    </a>
  );
}

export default function Overlays() {
  return (
    <>
      <CartDrawer />
      <SearchOverlay />
      <MobileMenu />
      <BottomNav />
      <Toaster />
      <FloatingWhatsApp />
    </>
  );
}
