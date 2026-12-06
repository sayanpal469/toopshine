import { Coupon, Customer, InventoryLog, Order, Product, nextSeq } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { randomToken } from '../utils/helpers.js';

/**
 * Reserve stock atomically: each decrement only succeeds if enough stock is left,
 * so two customers can never buy the last unit twice. Rolls back on any failure.
 */
export async function reserveStock(items, by = 'Store') {
  const qtyById = {};
  items.forEach((l) => (qtyById[l.id] = (qtyById[l.id] ?? 0) + l.qty));
  const done = [];
  try {
    for (const [id, qty] of Object.entries(qtyById)) {
      const r = await Product.updateOne({ id, stock: { $gte: qty } }, { $inc: { stock: -qty } });
      if (r.modifiedCount !== 1) {
        const p = await Product.findOne({ id }, { name: 1, stock: 1 }).lean();
        throw ApiError.conflict(p ? `Only ${p.stock} left of ${p.name}` : 'A product is out of stock', { code: 'OUT_OF_STOCK', details: { id, available: p?.stock ?? 0 } });
      }
      done.push([id, qty]);
    }
  } catch (e) {
    for (const [id, qty] of done) await Product.updateOne({ id }, { $inc: { stock: qty } });
    throw e;
  }
  return done;
}

export async function restock(order, reason, by) {
  if (order.restocked) return;
  for (const l of order.items) {
    await Product.updateOne({ id: l.id }, { $inc: { stock: l.qty } });
    await InventoryLog.create({ id: 'iv_' + randomToken(9), productId: l.id, delta: l.qty, reason: `${reason} (${order.id})`, by });
  }
  order.restocked = true;
}

/** Find or create the customer for an order (keyed by mobile number). */
export async function upsertCustomer({ name, phone, email, company, gstin, address }) {
  const existing = await Customer.findOne({ phone });
  if (existing) {
    if (existing.status === 'Blocked') throw ApiError.forbidden('We could not place this order. Please contact support.', { code: 'BLOCKED' });
    // fill in gaps only — never let a checkout overwrite details the store already has
    if (!existing.email && email) existing.email = email;
    if (!existing.company && company) existing.company = company;
    if (!existing.gstin && gstin) existing.gstin = gstin;
    if (!existing.address?.line && address) existing.address = address;
    if (existing.gstin || existing.company) existing.type = 'Business';
    await existing.save();
    return existing;
  }
  const seq = await nextSeq('customer', 5000);
  return Customer.create({ id: 'c' + seq, name, phone, email, company, gstin, address, type: gstin || company ? 'Business' : 'Retail' });
}

export async function newOrderId() {
  return 'TG' + (await nextSeq('order', 26200000));
}

/** Count a coupon use atomically — fails if the last use was just taken by someone else. */
export async function useCoupon(code) {
  if (!code) return;
  const r = await Coupon.updateOne({ code, $expr: { $or: [{ $eq: ['$limit', 0] }, { $lt: ['$used', '$limit'] }] } }, { $inc: { used: 1 } });
  if (r.modifiedCount !== 1) throw ApiError.badRequest('This coupon has just been fully used', { code: 'COUPON_INVALID' });
}

export const createOrderDoc = (data) => Order.create(data);
