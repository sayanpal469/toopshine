import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { productById, optionPrice, tierFor } from '../data/catalog';
import { SITE } from '../data/site';

const lineKey = (id, option) => `${id}|${option ?? ''}`;

export const useCart = create(
  persist(
    (set, get) => ({
      lines: [],
      add: (id, qty = 1, option = null) => {
        const p = productById[id];
        const opt = option ?? p?.option?.values[0] ?? null;
        const key = lineKey(id, opt);
        const lines = get().lines;
        const found = lines.find((l) => l.key === key);
        set({
          lines: found
            ? lines.map((l) => (l.key === key ? { ...l, qty: Math.min(9999, l.qty + qty) } : l))
            : [...lines, { key, id, option: opt, qty }],
        });
      },
      setQty: (key, qty) =>
        set({ lines: get().lines.map((l) => (l.key === key ? { ...l, qty: Math.max(1, Math.min(9999, qty)) } : l)) }),
      remove: (key) => set({ lines: get().lines.filter((l) => l.key !== key) }),
      clear: () => set({ lines: [] }),
    }),
    { name: 'tg-cart' },
  ),
);

/** Derived pricing for a cart line (option bump + bulk tier). */
export function priceLine(line) {
  const p = productById[line.id];
  const base = optionPrice(p, line.option);
  const tier = tierFor(line.qty);
  const unit = Math.round(base.price * (1 - tier.off / 100));
  return { product: p, unit, base: base.price, mrp: base.mrp, tier, total: unit * line.qty, mrpTotal: base.mrp * line.qty };
}

export function cartSummary(lines) {
  const priced = lines.map((l) => ({ ...l, ...priceLine(l) }));
  const subtotal = priced.reduce((s, l) => s + l.total, 0);
  const mrpTotal = priced.reduce((s, l) => s + l.mrpTotal, 0);
  const bulkSavings = priced.reduce((s, l) => s + (l.base - l.unit) * l.qty, 0);
  const shipping = subtotal === 0 || subtotal >= SITE.freeShippingAbove ? 0 : (SITE.flatShipping ?? 99);
  const gst = Math.round((subtotal * 18) / 118); // prices are GST-inclusive
  return {
    lines: priced,
    count: priced.reduce((s, l) => s + l.qty, 0),
    subtotal,
    mrpTotal,
    savings: mrpTotal - subtotal,
    bulkSavings,
    shipping,
    gst,
    total: subtotal + shipping,
    toFreeShipping: Math.max(0, SITE.freeShippingAbove - subtotal),
  };
}

export const useWishlist = create(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) => {
        const has = get().ids.includes(id);
        set({ ids: has ? get().ids.filter((x) => x !== id) : [id, ...get().ids] });
        return !has;
      },
    }),
    { name: 'tg-wishlist' },
  ),
);

export const useUI = create((set) => ({
  cartOpen: false,
  searchOpen: false,
  menuOpen: false,
  openCart: () => set({ cartOpen: true }),
  closeCart: () => set({ cartOpen: false }),
  openSearch: () => set({ searchOpen: true }),
  closeSearch: () => set({ searchOpen: false }),
  setMenu: (menuOpen) => set({ menuOpen }),
  /** Bulk WhatsApp enquiry sheet. `bulk` = { items: [{ id, option, qty }] } */
  bulk: null,
  openBulk: (items) => set({ bulk: { items } }),
  closeBulk: () => set({ bulk: null }),
}));

export const useOrders = create(
  persist((set) => ({ last: null, place: (order) => set({ last: order }) }), { name: 'tg-orders' }),
);

let toastId = 0;
export const useToasts = create((set, get) => ({
  items: [],
  push: (t) => {
    const id = ++toastId;
    set({ items: [...get().items.slice(-2), { id, ...t }] });
    setTimeout(() => set({ items: get().items.filter((x) => x.id !== id) }), t.duration ?? 3200);
  },
  dismiss: (id) => set({ items: get().items.filter((x) => x.id !== id) }),
}));

export const toast = (message, opts = {}) => useToasts.getState().push({ message, ...opts });
