import { Coupon, Order, Product } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { roundTo9 } from '../utils/helpers.js';

/** Same rules as the storefront: bigger options cost +14% per step unless the option is "flat". */
export function optionPrice(p, value) {
  if (!p.option || !value || p.option.flat) return p.price;
  const idx = Math.max(0, p.option.values.indexOf(value));
  return roundTo9(p.price * (1 + idx * 0.14));
}

export const tierFor = (tiers, qty) => [...tiers].sort((a, b) => b.min - a.min).find((t) => qty >= t.min) ?? { min: 1, off: 0 };

/**
 * Price a cart entirely on the server from database prices.
 * lines: [{ id, option, qty, price? }]. `price` is only honoured when allowPriceOverride (admin quotes).
 */
export async function priceCart(lines, settings, { allowPriceOverride = false, requireActive = true } = {}) {
  if (!lines.length) throw ApiError.badRequest('Your cart is empty');
  const seen = new Set();
  for (const l of lines) {
    const k = `${l.id}|${l.option ?? ''}`;
    if (seen.has(k)) throw ApiError.badRequest('Duplicate items in cart');
    seen.add(k);
  }
  const products = await Product.find({ id: { $in: [...new Set(lines.map((l) => l.id))] } }).lean();
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));

  const items = lines.map((l) => {
    const p = byId[l.id];
    if (!p || (requireActive && p.status !== 'Active')) throw ApiError.badRequest('One of the products is no longer available', { code: 'PRODUCT_UNAVAILABLE', details: { id: l.id } });
    let option = l.option ?? null;
    if (p.option?.values?.length) {
      if (!option) option = p.option.values[0];
      if (!p.option.values.includes(option)) throw ApiError.badRequest(`Choose a valid ${p.option.label.toLowerCase()} for ${p.name}`);
    } else option = null;
    const base = optionPrice(p, option);
    const tierPrice = Math.round(base * (1 - tierFor(settings.tiers, l.qty).off / 100));
    const price = allowPriceOverride && Number.isInteger(l.price) ? l.price : tierPrice;
    return { id: p.id, code: p.code, name: p.name, image: p.images?.[0] ?? '', option, qty: l.qty, unit: p.unit, price, total: price * l.qty, hsn: p.hsn };
  });
  const subtotal = items.reduce((s, l) => s + l.total, 0);
  return { items, subtotal, products: byId };
}

/** Validates a coupon for a subtotal and phone; returns { coupon, discount, freeShipping }. */
export async function applyCoupon(code, subtotal, phone) {
  if (!code) return { coupon: null, discount: 0, freeShipping: false };
  const c = await Coupon.findOne({ code: String(code).toUpperCase() }).lean();
  const bad = (m) => {
    throw ApiError.badRequest(m, { code: 'COUPON_INVALID' });
  };
  if (!c || !c.active) bad('This coupon code is not valid');
  if (c.expires && new Date(c.expires) < new Date()) bad('This coupon has expired');
  if (c.limit && c.used >= c.limit) bad('This coupon has been fully used');
  if (subtotal < c.minOrder) bad(`Add items worth ₹${(c.minOrder - subtotal).toLocaleString('en-IN')} more to use this coupon`);
  if (c.perCustomer && phone) {
    const used = await Order.countDocuments({ phone, coupon: c.code, status: { $ne: 'Cancelled' } });
    if (used >= c.perCustomer) bad('You have already used this coupon');
  }
  let discount = 0;
  if (c.type === 'percent') {
    discount = Math.round((subtotal * c.value) / 100);
    if (c.maxDiscount) discount = Math.min(discount, c.maxDiscount);
  } else if (c.type === 'flat') discount = Math.min(c.value, subtotal);
  return { coupon: c, discount, freeShipping: c.type === 'shipping' };
}

export function totals({ subtotal, discount, freeShipping, pay }, settings) {
  const after = Math.max(0, subtotal - discount);
  const shipping = freeShipping || subtotal >= settings.shipping.freeAbove ? 0 : settings.shipping.flatRate;
  const codFee = pay === 'cod' ? settings.shipping.codFee || 0 : 0;
  const total = after + shipping + codFee;
  const rate = settings.tax.defaultGst;
  return { shipping: shipping + codFee, total, gst: Math.round((total * rate) / (100 + rate)) };
}
