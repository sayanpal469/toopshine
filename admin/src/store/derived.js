import { useMemo } from 'react';
import { useDB } from './db';

/** Live counts for sidebar badges. */
export function useNavCounts() {
  const orders = useDB((s) => s.orders);
  const enquiries = useDB((s) => s.enquiries);
  const reviews = useDB((s) => s.reviews);
  const products = useDB((s) => s.products);
  return useMemo(
    () => ({
      orders: orders.filter((o) => o.status === 'Placed' || o.status === 'Packed').length,
      enquiries: enquiries.filter((e) => e.status === 'New').length,
      reviews: reviews.filter((r) => r.status === 'Pending').length,
      stock: products.filter((p) => p.status === 'Active' && p.stock <= p.lowStockAt).length,
    }),
    [orders, enquiries, reviews, products],
  );
}

/** Alerts for the bell menu — computed from current data. */
export function useAlerts() {
  const orders = useDB((s) => s.orders);
  const enquiries = useDB((s) => s.enquiries);
  const reviews = useDB((s) => s.reviews);
  const products = useDB((s) => s.products);
  return useMemo(() => {
    const out = [];
    const toPack = orders.filter((o) => o.status === 'Placed');
    if (toPack.length) out.push({ id: 'pack-' + toPack.length, tone: 'info', title: `${toPack.length} order${toPack.length > 1 ? 's' : ''} waiting to be packed`, body: `Oldest: ${toPack.at(-1).id} · ${toPack.at(-1).name}`, href: '/orders?status=Placed', at: toPack.at(-1).createdAt });
    const out0 = products.filter((p) => p.status === 'Active' && p.stock === 0);
    if (out0.length) out.push({ id: 'oos-' + out0.length, tone: 'danger', title: `${out0.length} product${out0.length > 1 ? 's' : ''} out of stock`, body: out0.slice(0, 2).map((p) => p.name).join(', '), href: '/inventory?filter=out', at: new Date().toISOString() });
    const low = products.filter((p) => p.status === 'Active' && p.stock > 0 && p.stock <= p.lowStockAt);
    if (low.length) out.push({ id: 'low-' + low.length, tone: 'warning', title: `${low.length} product${low.length > 1 ? 's' : ''} running low`, body: low.slice(0, 2).map((p) => `${p.name} (${p.stock})`).join(', '), href: '/inventory?filter=low', at: new Date().toISOString() });
    enquiries
      .filter((e) => e.status === 'New')
      .slice(0, 3)
      .forEach((e) => out.push({ id: 'enq-' + e.id, tone: 'success', title: `New bulk enquiry · ${e.company || e.name}`, body: `${e.items.length} item${e.items.length > 1 ? 's' : ''} via ${e.source}`, href: `/enquiries?open=${e.id}`, at: e.createdAt }));
    const pend = reviews.filter((r) => r.status === 'Pending');
    if (pend.length) out.push({ id: 'rev-' + pend.length, tone: 'info', title: `${pend.length} review${pend.length > 1 ? 's' : ''} awaiting approval`, body: 'Moderate before they show on the store', href: '/reviews', at: pend[0].createdAt });
    return out;
  }, [orders, enquiries, reviews, products]);
}

export const stockState = (p) => (p.stock === 0 ? 'Out of stock' : p.stock <= p.lowStockAt ? 'Low stock' : 'In stock');
