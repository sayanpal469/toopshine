import { daysAgo, fmtShort } from './utils';

export const COUNTED = (o) => o.status !== 'Cancelled' && o.payStatus !== 'Failed';

/** Orders within [start, end). */
export const inRange = (orders, start, end = new Date(8640000000000000)) => orders.filter((o) => {
  const t = new Date(o.createdAt);
  return t >= start && t < end;
});

/** Current + previous window for a given number of days. */
export function windows(orders, days) {
  const start = daysAgo(days - 1);
  const prevStart = daysAgo(days * 2 - 1);
  return { cur: inRange(orders, start), prev: inRange(orders, prevStart, start), start, prevStart };
}

export function totals(orders) {
  const ok = orders.filter(COUNTED);
  const revenue = ok.reduce((s, o) => s + o.total, 0);
  return { revenue, orders: ok.length, aov: ok.length ? revenue / ok.length : 0, units: ok.reduce((s, o) => s + o.items.reduce((a, l) => a + l.qty, 0), 0) };
}

/** Daily (≤31 days) or weekly buckets with previous-period overlay. */
export function series(orders, days) {
  const step = days > 31 ? 7 : 1;
  const buckets = Math.ceil(days / step);
  const out = [];
  for (let b = buckets - 1; b >= 0; b--) {
    const start = daysAgo(b * step + step - 1);
    const end = new Date(daysAgo(b * step).getTime() + 86400000);
    const pStart = new Date(start.getTime() - days * 86400000);
    const pEnd = new Date(end.getTime() - days * 86400000);
    const cur = inRange(orders, start, end).filter(COUNTED);
    const prev = inRange(orders, pStart, pEnd).filter(COUNTED);
    out.push({
      label: step === 1 ? (days <= 7 ? start.toLocaleDateString('en-IN', { weekday: 'short' }) : fmtShort(start)) : fmtShort(start),
      revenue: cur.reduce((s, o) => s + o.total, 0),
      prev: prev.reduce((s, o) => s + o.total, 0),
      orders: cur.length,
    });
  }
  return out;
}

export function byCategory(orders, products, categories) {
  const cat = Object.fromEntries(products.map((p) => [p.id, p.category]));
  const sums = {};
  orders.filter(COUNTED).forEach((o) => o.items.forEach((l) => (sums[cat[l.id]] = (sums[cat[l.id]] ?? 0) + l.total)));
  return categories.map((c) => ({ id: c.id, name: c.short ?? c.name, value: sums[c.id] ?? 0 })).sort((a, b) => b.value - a.value);
}

export function topProducts(orders, n = 6) {
  const m = {};
  orders.filter(COUNTED).forEach((o) =>
    o.items.forEach((l) => {
      m[l.id] ??= { id: l.id, name: l.name, image: l.image, code: l.code, qty: 0, revenue: 0 };
      m[l.id].qty += l.qty;
      m[l.id].revenue += l.total;
    }),
  );
  return Object.values(m).sort((a, b) => b.revenue - a.revenue).slice(0, n);
}
