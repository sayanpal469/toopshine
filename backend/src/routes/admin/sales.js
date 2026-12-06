import { Router } from 'express';
import { z } from 'zod';
import { validate, zDate, zIds, zKey, zKeyParam, zMoney, zOptEmail, zOptGstin, zPhone, zQty, zReqText, zText } from '../../middleware/validate.js';
import { Customer, Enquiry, Order, Product, nextSeq } from '../../models/index.js';
import { logActivity } from '../../services/audit.js';
import { newOrderId, reserveStock, restock } from '../../services/orders.js';
import { optionPrice, priceCart, tierFor, totals } from '../../services/pricing.js';
import { refundPayment, syncOrderPayment } from '../../services/razorpay.js';
import { getSettings } from '../../services/settings.js';
import { ApiError, ah } from '../../utils/ApiError.js';

const r = Router();

/* ───────── Orders ───────── */
/** Which status can follow which. Anything else is refused. */
const NEXT = {
  Placed: ['Packed', 'Cancelled'],
  Packed: ['Placed', 'Cancelled'], // → Shipped only through /ship (needs AWB)
  Shipped: ['Out for delivery', 'Delivered', 'Returned', 'Cancelled'],
  'Out for delivery': ['Delivered', 'Returned'],
  Delivered: ['Returned'],
  Cancelled: [],
  Returned: [],
};

async function applyStatus(order, status, note, req) {
  if (!NEXT[order.status]?.includes(status)) throw ApiError.badRequest(`Can't move ${order.id} from ${order.status} to ${status}`, { code: 'BAD_TRANSITION' });
  order.status = status;
  order.timeline.push({ status, at: new Date(), note });
  if (status === 'Delivered' && order.pay === 'cod' && order.payStatus === 'Pending') order.payStatus = 'Paid';
  if (status === 'Cancelled' || status === 'Returned') {
    if (order.payStatus === 'Paid') {
      const left = order.total - (order.refund ?? 0);
      // paid online → the money really goes back through Razorpay; if Razorpay refuses, nothing changes
      if (left > 0) await refundPayment(order, left, req.admin.name);
      order.payStatus = 'Refunded';
      order.refund = order.total;
      if (order.payment?.provider === 'razorpay') order.timeline.push({ status: 'Refund', at: new Date(), note: `₹${left} refunded to customer via Razorpay` });
    } else if (order.payStatus === 'Pending') order.payStatus = 'Failed';
    await restock(order, status === 'Cancelled' ? 'Order cancelled' : 'Order returned', req.admin.name);
  }
}

r.get(
  '/orders',
  validate({ query: z.object({ limit: z.coerce.number().int().min(1).max(5000).default(2000) }) }),
  ah(async (req, res) => res.json({ data: await Order.find().sort({ createdAt: -1 }).limit(req.valid.query.limit) })),
);

r.post(
  '/orders/status',
  validate({ body: z.object({ ids: zIds.max(200), status: z.enum(['Placed', 'Packed', 'Out for delivery', 'Delivered', 'Cancelled', 'Returned']), note: zText(200).default('') }) }),
  ah(async (req, res) => {
    const { ids, status, note } = req.valid.body;
    const orders = await Order.find({ id: { $in: ids } });
    if (orders.length !== ids.length) throw ApiError.notFound('Some orders were not found');
    // check every transition first, then apply + save one by one (a gateway refund may fail midway)
    for (const o of orders) if (!NEXT[o.status]?.includes(status)) throw ApiError.badRequest(`Can't move ${o.id} from ${o.status} to ${status}`, { code: 'BAD_TRANSITION' });
    for (const o of orders) {
      await applyStatus(o, status, note, req);
      await o.save();
    }
    await logActivity(req, 'order', ids.length > 1 ? `${ids.length} orders marked ${status}` : `Order ${ids[0]} marked ${status}`);
    res.json({ data: orders });
  }),
);

r.post(
  '/orders/:id/ship',
  validate({ params: zKeyParam, body: z.object({ courier: zReqText(60, 'Courier'), awb: z.string().trim().toUpperCase().min(6, 'Enter the AWB / tracking number').max(40).regex(/^[A-Z0-9 -]+$/, 'AWB: letters and numbers only') }) }),
  ah(async (req, res) => {
    const o = await Order.findOne({ id: req.valid.params.id });
    if (!o) throw ApiError.notFound('Order not found');
    if (!['Placed', 'Packed'].includes(o.status)) throw ApiError.badRequest(`Order is already ${o.status}`, { code: 'BAD_TRANSITION' });
    const { courier, awb } = req.valid.body;
    Object.assign(o, { courier, awb, status: 'Shipped' });
    o.timeline.push({ status: 'Shipped', at: new Date(), note: `${courier} · AWB ${awb}` });
    await o.save();
    await logActivity(req, 'order', `Order ${o.id} shipped via ${courier}`);
    res.json({ order: o });
  }),
);

r.patch(
  '/orders/:id',
  validate({ params: zKeyParam, body: z.object({ notes: zText(1000).optional(), payStatus: z.literal('Paid').optional() }) }),
  ah(async (req, res) => {
    const o = await Order.findOne({ id: req.valid.params.id });
    if (!o) throw ApiError.notFound('Order not found');
    if (req.valid.body.notes !== undefined) o.notes = req.valid.body.notes;
    if (req.valid.body.payStatus === 'Paid') {
      if (o.payStatus !== 'Pending' || ['Cancelled', 'Returned'].includes(o.status)) throw ApiError.badRequest('Only pending payments can be marked paid');
      // Razorpay orders can't be marked paid by hand — Razorpay must confirm the money
      if (o.payment?.provider === 'razorpay') {
        const r = await syncOrderPayment(o);
        if (!r.ok) throw ApiError.badRequest('Razorpay has no completed payment for this order yet', { code: 'NOT_PAID' });
        if (req.valid.body.notes !== undefined) await Order.updateOne({ _id: o._id }, { $set: { notes: req.valid.body.notes } });
        return res.json({ order: await Order.findById(o._id) });
      }
      o.payStatus = 'Paid';
      o.payment = { ...(o.payment?.toObject?.() ?? {}), provider: o.payment?.provider || 'manual', paidAt: new Date() };
      o.timeline.push({ status: 'Payment', at: new Date(), note: `Marked paid by ${req.admin.name}` });
      await logActivity(req, 'order', `Payment received for ${o.id}`);
    }
    await o.save();
    res.json({ order: o });
  }),
);

r.post(
  '/orders/:id/refund',
  validate({ params: zKeyParam, body: z.object({ amount: zMoney.refine((v) => v > 0, 'Enter an amount') }) }),
  ah(async (req, res) => {
    const o = await Order.findOne({ id: req.valid.params.id });
    if (!o) throw ApiError.notFound('Order not found');
    if (!['Paid', 'Refunded'].includes(o.payStatus) || o.pay === 'cod' || o.total - (o.refund ?? 0) <= 0) throw ApiError.badRequest('Only paid online orders can be refunded here');
    const amount = req.valid.body.amount;
    if (amount > o.total - (o.refund ?? 0)) throw ApiError.badRequest(`You can refund at most ₹${o.total - (o.refund ?? 0)}`);
    const rf = await refundPayment(o, amount, req.admin.name); // real refund for Razorpay payments; throws if refused
    o.refund = (o.refund ?? 0) + amount;
    o.payStatus = 'Refunded';
    o.timeline.push({ status: 'Refund', at: new Date(), note: rf ? `₹${amount} refunded via Razorpay (${rf.id})` : `₹${amount} refunded (recorded manually)` });
    await o.save();
    await logActivity(req, 'order', `Refunded ₹${amount} on ${o.id}`);
    res.json({ order: o });
  }),
);

/** Manual order (phone / WhatsApp / converted quote). Prices come from the database unless the admin overrides them per line. */
r.post(
  '/orders',
  validate({
    body: z.object({
      customerId: zKey,
      items: z.array(z.object({ id: zKey, option: zText(60).nullable().optional(), qty: zQty, price: zMoney.optional() })).min(1).max(50),
      pay: z.enum(['upi', 'card', 'net', 'cod']),
      payStatus: z.enum(['Pending', 'Paid']).default('Pending'),
      source: z.enum(['Phone', 'WhatsApp', 'Admin']).default('Phone'),
      enquiryId: zKey.optional(),
      note: zText(200).default(''),
    }),
  }),
  ah(async (req, res) => {
    const b = req.valid.body;
    const c = await Customer.findOne({ id: b.customerId });
    if (!c) throw ApiError.badRequest('Customer not found');
    const settings = await getSettings();
    const { items, subtotal } = await priceCart(b.items, settings, { allowPriceOverride: true, requireActive: false });
    const t = totals({ subtotal, discount: 0, freeShipping: !!b.enquiryId, pay: b.pay }, settings);
    await reserveStock(items, req.admin.name);
    const order = await Order.create({
      id: await newOrderId(),
      customerId: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      company: c.company,
      gstin: c.gstin,
      address: c.address,
      items,
      subtotal,
      shipping: t.shipping,
      discount: 0,
      coupon: '',
      gst: t.gst,
      total: t.total,
      pay: b.pay,
      payStatus: b.payStatus,
      status: 'Placed',
      timeline: [{ status: 'Placed', at: new Date(), note: b.enquiryId ? `From bulk enquiry ${b.enquiryId}` : b.note || `Created by ${req.admin.name}` }],
      source: b.source,
      enquiryId: b.enquiryId ?? '',
      notes: b.enquiryId ? `Bulk enquiry ${b.enquiryId}` : '',
    });
    let enquiry;
    if (b.enquiryId) {
      enquiry = await Enquiry.findOneAndUpdate({ id: b.enquiryId }, { $set: { status: 'Won', orderId: order.id, quote: order.total }, $push: { history: { at: new Date(), text: `Converted to order ${order.id}` } } }, { new: true });
    }
    await logActivity(req, 'order', `Manual order ${order.id} created for ${c.name}`);
    res.status(201).json({ order, enquiry });
  }),
);

/* ───────── Bulk enquiries ───────── */
const zEnqItems = z.array(z.object({ id: zKey, option: zText(60).nullable().optional(), qty: zQty })).min(1).max(50);

async function estimate(items) {
  const settings = await getSettings();
  const products = await Product.find({ id: { $in: items.map((i) => i.id) } }).lean();
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  if (products.length !== new Set(items.map((i) => i.id)).size) throw ApiError.badRequest('A product in this enquiry does not exist');
  return items.reduce((s, it) => s + Math.round(optionPrice(byId[it.id], it.option) * (1 - tierFor(settings.tiers, it.qty).off / 100)) * it.qty, 0);
}

r.get('/enquiries', ah(async (_req, res) => res.json({ data: await Enquiry.find().sort({ createdAt: -1 }).limit(2000) })));

r.post(
  '/enquiries',
  validate({ body: z.object({ name: zReqText(80, 'Name'), company: zText(120).default(''), phone: zPhone, email: zOptEmail, city: zText(60).default(''), source: z.enum(['WhatsApp', 'Bulk form', 'Phone', 'Email']), items: zEnqItems, notes: zText(2000).default('') }) }),
  ah(async (req, res) => {
    const b = req.valid.body;
    const e = await Enquiry.create({ ...b, id: 'BQ-' + (await nextSeq('enquiry', 1300)), estValue: await estimate(b.items), history: [{ at: new Date(), text: `Enquiry logged (${b.source}) by ${req.admin.name}` }] });
    await logActivity(req, 'enquiry', `Enquiry ${e.id} added for ${e.company || e.name}`);
    res.status(201).json({ enquiry: e });
  }),
);

r.put(
  '/enquiries/:id',
  validate({
    params: zKeyParam,
    body: z.object({ status: z.enum(['New', 'Contacted', 'Quoted', 'Won', 'Lost']), items: zEnqItems, quote: zMoney.default(0), notes: zText(2000).default(''), followUp: zDate.nullable().default(null), historyText: zText(200).optional() }),
  }),
  ah(async (req, res) => {
    const e = await Enquiry.findOne({ id: req.valid.params.id });
    if (!e) throw ApiError.notFound('Enquiry not found');
    const b = req.valid.body;
    const text = b.historyText || (b.status !== e.status ? `Status → ${b.status}` : 'Details updated');
    Object.assign(e, { status: b.status, items: b.items, quote: b.quote, notes: b.notes, followUp: b.followUp, estValue: await estimate(b.items) });
    e.history.push({ at: new Date(), text: `${text} · ${req.admin.name}` });
    await e.save();
    await logActivity(req, 'enquiry', `${e.id}: ${text}`);
    res.json({ enquiry: e });
  }),
);

/* ───────── Customers ───────── */
const zCustomer = z.object({
  name: zReqText(80, 'Name'),
  phone: zPhone,
  email: zOptEmail,
  type: z.enum(['Retail', 'Business']).default('Retail'),
  company: zText(120).default(''),
  gstin: zOptGstin,
  address: z.object({ line: zText(200).default(''), city: zText(60).default(''), state: zText(60).default(''), pin: z.union([z.string().regex(/^[1-9]\d{5}$/, 'Pincode: 6 digits'), z.literal('')]).default('') }),
  status: z.enum(['Active', 'Blocked']).default('Active'),
  notes: zText(1000).default(''),
  tags: z.array(zReqText(40)).max(10).default([]),
});

r.get('/customers', ah(async (_req, res) => res.json({ data: await Customer.find().sort({ createdAt: -1 }).limit(5000) })));

r.post(
  '/customers',
  validate({ body: zCustomer }),
  ah(async (req, res) => {
    const b = req.valid.body;
    if (await Customer.exists({ phone: b.phone })) throw ApiError.conflict('A customer with this mobile number already exists', { code: 'DUPLICATE' });
    const c = await Customer.create({ ...b, id: 'c' + (await nextSeq('customer', 5000)), type: b.gstin || b.company ? 'Business' : b.type });
    await logActivity(req, 'customer', `Added customer ${c.name}`);
    res.status(201).json({ customer: c });
  }),
);

r.put(
  '/customers/:id',
  validate({ params: zKeyParam, body: zCustomer }),
  ah(async (req, res) => {
    const b = req.valid.body;
    if (await Customer.exists({ phone: b.phone, id: { $ne: req.valid.params.id } })) throw ApiError.conflict('Another customer has this mobile number', { code: 'DUPLICATE' });
    const c = await Customer.findOneAndUpdate({ id: req.valid.params.id }, { $set: { ...b, type: b.gstin || b.company ? 'Business' : b.type } }, { new: true, runValidators: true });
    if (!c) throw ApiError.notFound('Customer not found');
    await logActivity(req, 'customer', `${b.status === 'Blocked' ? 'Blocked' : 'Saved'} customer ${c.name}`);
    res.json({ customer: c });
  }),
);

export default r;
