import { Router } from 'express';
import { z } from 'zod';
import { formLimiter, honeypot, lookupLimiter, orderLimiter } from '../../middleware/security.js';
import { validate, zKey, zKeyParam, zOptEmail, zOptGstin, zPhone, zPincode, zQty, zReqText, zText } from '../../middleware/validate.js';
import { Category, Coupon, Enquiry, Kit, Order, Product, Review, nextSeq } from '../../models/index.js';
import { logActivity } from '../../services/audit.js';
import { newOrderId, reserveStock, restock, upsertCustomer, useCoupon } from '../../services/orders.js';
import { ONLINE, createGatewayOrder, gatewayEnabled, settlePayment, validCheckoutSignature } from '../../services/razorpay.js';
import { applyCoupon, optionPrice, priceCart, tierFor, totals } from '../../services/pricing.js';
import { getSettings, getStorefront, publicSettings } from '../../services/settings.js';
import { ApiError, ah } from '../../utils/ApiError.js';
import { randomToken } from '../../utils/helpers.js';

const r = Router();

/** Fields the public may see. Cost price, internal SEO drafts etc. stay private. */
const publicProduct = (p) => ({
  id: p.id,
  code: p.code,
  name: p.name,
  desc: p.desc,
  category: p.category,
  images: p.images,
  price: p.price,
  mrp: p.mrp,
  stock: p.stock,
  lowStock: p.stock > 0 && p.stock <= p.lowStockAt,
  unit: p.unit,
  badges: p.badges,
  option: p.option?.values?.length ? { label: p.option.label, values: p.option.values, flat: p.option.flat } : null,
  features: p.features,
  idealFor: p.idealFor,
  featured: p.featured,
  rating: p.rating,
  reviews: p.reviews,
  seoTitle: p.seoTitle,
  seoDescription: p.seoDescription,
});
const publicReview = (r) => ({ id: r.id, productId: r.productId, name: r.name, role: r.role, rating: r.rating, text: r.text, verified: r.verified, reply: r.reply, createdAt: r.createdAt });

const cache = (s) => (_req, res, next) => {
  res.set('Cache-Control', `public, max-age=${s}, stale-while-revalidate=${s * 4}`);
  next();
};

/** One request loads the whole storefront. */
r.get(
  '/catalog',
  cache(60),
  ah(async (_req, res) => {
    const [products, categories, kits, testimonials, settings, storefront] = await Promise.all([
      Product.find({ status: 'Active' }).sort({ code: 1 }).lean(),
      Category.find({ visible: true }).sort({ order: 1 }).lean(),
      Kit.find({ active: true }).lean(),
      Review.find({ status: 'Approved', featured: true }).sort({ createdAt: -1 }).limit(12).lean(),
      getSettings(),
      getStorefront(),
    ]);
    const live = new Set(products.map((p) => p.id));
    res.json({
      products: products.map(publicProduct),
      categories: categories.map(({ id, name, short, blurb, image, tint }) => ({ id, name, short, blurb, image, tint })),
      kits: kits.filter((k) => k.items.every((i) => live.has(i.id))).map(({ id, name, tagline, image, items, off }) => ({ id, name, tagline, image, items, off })),
      testimonials: testimonials.map(publicReview),
      settings: publicSettings(settings),
      storefront: {
        announcements: storefront.announcements.filter((a) => a.active).map((a) => a.text),
        heroSlides: storefront.heroSlides.filter((s) => s.active),
        industries: storefront.industries,
        stats: storefront.stats,
      },
    });
  }),
);

r.get(
  '/products/:id/reviews',
  cache(60),
  validate({ params: zKeyParam }),
  ah(async (req, res) => {
    const list = await Review.find({ productId: req.valid.params.id, status: 'Approved' }).sort({ createdAt: -1 }).limit(50).lean();
    res.json({ data: list.map(publicReview) });
  }),
);

/* ───────── Checkout ───────── */
const zLines = z.array(z.object({ id: zKey, option: zText(60).nullable().optional(), qty: zQty.refine((q) => q <= 9999, 'Max 9,999 per item') })).min(1, 'Your cart is empty').max(50);

const zCheckout = z.object({
  name: zReqText(80, 'Name'),
  phone: zPhone,
  email: zOptEmail,
  address: z.object({ line: zReqText(200, 'Address'), landmark: zText(100).default(''), pin: zPincode, city: zReqText(60, 'City'), state: zReqText(60, 'State') }),
  company: zText(120).default(''),
  gstin: zOptGstin,
  pay: z.enum(['upi', 'card', 'net', 'cod']),
  coupon: z.string().trim().toUpperCase().max(16).regex(/^[A-Z0-9]*$/).default(''),
  items: zLines,
  website: z.string().max(0).optional(), // honeypot
});

r.post(
  '/coupons/check',
  lookupLimiter,
  validate({ body: z.object({ code: z.string().trim().toUpperCase().min(3).max(16).regex(/^[A-Z0-9]+$/, 'Invalid code'), items: zLines, phone: zPhone.optional() }) }),
  ah(async (req, res) => {
    const settings = await getSettings();
    const { subtotal } = await priceCart(req.valid.body.items, settings);
    const { coupon, discount, freeShipping } = await applyCoupon(req.valid.body.code, subtotal, req.valid.body.phone);
    res.json({ code: coupon.code, discount, freeShipping, description: coupon.description });
  }),
);

r.post(
  '/orders',
  orderLimiter,
  honeypot,
  validate({ body: zCheckout }),
  ah(async (req, res) => {
    const b = req.valid.body;
    const settings = await getSettings();
    const pub = publicSettings(settings);
    if (!pub.payments[b.pay]) throw ApiError.badRequest('This payment method is not available');

    // prices, options and tiers come from the database — whatever the browser sent is ignored
    const { items, subtotal } = await priceCart(b.items, settings);
    const { coupon, discount, freeShipping } = await applyCoupon(b.coupon, subtotal, b.phone);
    const t = totals({ subtotal, discount, freeShipping, pay: b.pay }, settings);
    if (b.pay === 'cod' && t.total > settings.shipping.codLimit) throw ApiError.badRequest(`Cash on delivery is available up to ₹${settings.shipping.codLimit.toLocaleString('en-IN')}`);

    const address = { line: [b.address.line, b.address.landmark].filter(Boolean).join(', ').slice(0, 200), city: b.address.city, state: b.address.state, pin: b.address.pin };
    const customer = await upsertCustomer({ name: b.name, phone: b.phone, email: b.email, company: b.company, gstin: b.gstin, address });

    const reserved = await reserveStock(items);
    let order;
    try {
      if (coupon) await useCoupon(coupon.code);
      order = await Order.create({
        id: await newOrderId(),
        customerId: customer.id,
        name: b.name,
        phone: b.phone,
        email: b.email,
        company: b.company,
        gstin: b.gstin,
        address,
        items,
        subtotal,
        shipping: t.shipping,
        discount,
        coupon: coupon?.code ?? '',
        gst: t.gst,
        total: t.total,
        pay: b.pay,
        // online payments stay Pending until the gateway (or the admin) confirms them
        payStatus: 'Pending',
        payment: { provider: ONLINE.has(b.pay) ? (gatewayEnabled() ? 'razorpay' : 'manual') : '' },
        status: 'Placed',
        timeline: [{ status: 'Placed', at: new Date(), note: 'Placed on website' }],
        source: 'Website',
      });
    } catch (e) {
      for (const [id, qty] of reserved) await Product.updateOne({ id }, { $inc: { stock: qty } });
      throw e;
    }

    // online payment → open a Razorpay order for exactly this total
    let razorpay = null;
    if (gatewayEnabled() && ONLINE.has(b.pay)) {
      try {
        razorpay = await createGatewayOrder(order);
      } catch (e) {
        // couldn't reach the gateway: undo the order so stock and coupon aren't held
        order.status = 'Cancelled';
        order.payStatus = 'Failed';
        order.timeline.push({ status: 'Cancelled', at: new Date(), note: 'Payment service unavailable' });
        await restock(order, 'Payment service unavailable', 'System');
        await order.save();
        if (coupon) await Coupon.updateOne({ code: coupon.code, used: { $gt: 0 } }, { $inc: { used: -1 } });
        throw e;
      }
    }
    await logActivity({ ip: req.ip }, 'order', `New order ${order.id} from ${order.name}`);
    res.status(201).json({ order: orderSummary(order), razorpay });
  }),
);

const orderSummary = (o) => ({
  id: o.id,
  createdAt: o.createdAt,
  name: o.name,
  city: o.address?.city,
  pay: o.pay,
  payStatus: o.payStatus,
  status: o.status,
  subtotal: o.subtotal,
  discount: o.discount,
  shipping: o.shipping,
  gst: o.gst,
  total: o.total,
  count: o.items.reduce((s, l) => s + l.qty, 0),
  items: o.items.map(({ id, name, image, option, qty, price, total }) => ({ id, name, image, option, qty, price, total })),
});

/* ───────── Razorpay ───────── */
const zOrderRef = { orderId: z.string().trim().toUpperCase().regex(/^TG\d{6,10}$/, 'Invalid order'), phone: zPhone };

/** Browser callback after the Razorpay popup. Signature + a server-side fetch from Razorpay decide — never the browser. */
r.post(
  '/payments/razorpay/verify',
  lookupLimiter,
  validate({
    body: z.object({
      ...zOrderRef,
      razorpay_order_id: z.string().regex(/^order_[A-Za-z0-9]{6,40}$/),
      razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]{6,40}$/),
      razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/),
    }),
  }),
  ah(async (req, res) => {
    if (!gatewayEnabled()) throw ApiError.notFound();
    const b = req.valid.body;
    const order = await Order.findOne({ id: b.orderId, phone: b.phone });
    if (!order || order.payment?.rzpOrderId !== b.razorpay_order_id) throw ApiError.badRequest('Payment does not match this order', { code: 'PAYMENT_MISMATCH' });
    if (!validCheckoutSignature(b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature)) throw ApiError.badRequest('Payment could not be verified', { code: 'BAD_SIGNATURE' });
    const result = await settlePayment(b.razorpay_payment_id, { source: 'checkout' });
    if (!result.ok) {
      const msg = { FAILED: 'The payment failed. You can try again.', NOT_CAPTURED: 'Payment is still processing. We’ll confirm it shortly.', ORDER_CLOSED: 'This order had expired — your payment will be refunded automatically.' }[result.reason] ?? 'Payment could not be confirmed.';
      return res.status(result.reason === 'NOT_CAPTURED' ? 202 : 400).json({ error: { code: result.reason, message: msg }, order: result.order ? orderSummary(result.order) : undefined });
    }
    res.json({ order: orderSummary(result.order) });
  }),
);

/** Re-open the popup for an unpaid order (customer closed it, or the payment failed). */
r.post(
  '/payments/razorpay/retry',
  lookupLimiter,
  validate({ body: z.object(zOrderRef) }),
  ah(async (req, res) => {
    if (!gatewayEnabled()) throw ApiError.notFound();
    const order = await Order.findOne({ id: req.valid.body.orderId, phone: req.valid.body.phone });
    if (!order || !ONLINE.has(order.pay)) throw ApiError.notFound('Order not found');
    if (order.payStatus === 'Paid') return res.json({ order: orderSummary(order), razorpay: null });
    if (order.payStatus !== 'Pending' || order.status !== 'Placed') throw ApiError.badRequest('This order can no longer be paid. Please place it again.', { code: 'ORDER_CLOSED' });
    if (order.payment?.expiresAt && order.payment.expiresAt < new Date()) throw ApiError.badRequest('The payment window has closed. Please place the order again.', { code: 'ORDER_CLOSED' });
    if ((order.payment?.attempts ?? 0) >= 5) throw ApiError.badRequest('Too many payment attempts for this order. Please contact us.');
    // keep the original deadline — retries can't extend how long stock is held
    const expiresAt = order.payment.expiresAt;
    const razorpay = await createGatewayOrder(order);
    order.payment.expiresAt = expiresAt;
    await order.save();
    res.json({ order: orderSummary(order), razorpay: { ...razorpay, expiresAt } });
  }),
);

/** Order status lookup needs both the order number and the phone used — order numbers alone reveal nothing. */
r.post(
  '/orders/track',
  lookupLimiter,
  validate({ body: z.object({ id: z.string().trim().toUpperCase().regex(/^TG\d{6,10}$/, 'Enter your order number'), phone: zPhone }) }),
  ah(async (req, res) => {
    const o = await Order.findOne({ id: req.valid.body.id, phone: req.valid.body.phone }).lean();
    if (!o) throw ApiError.notFound('No order found with that number and mobile');
    res.json({ order: { id: o.id, createdAt: o.createdAt, status: o.status, payStatus: o.payStatus, total: o.total, courier: o.courier, awb: o.awb, city: o.address?.city, timeline: o.timeline.map(({ status, at }) => ({ status, at })), items: o.items.map(({ name, option, qty }) => ({ name, option, qty })) } });
  }),
);

/* ───────── Bulk enquiry (WhatsApp / Bulk page) ───────── */
r.post(
  '/enquiries',
  formLimiter,
  honeypot,
  validate({
    body: z.object({
      name: zReqText(80, 'Name'),
      company: zText(120).default(''),
      phone: zPhone,
      email: zOptEmail,
      city: zText(60).default(''),
      source: z.enum(['WhatsApp', 'Bulk form']).default('Bulk form'),
      message: zText(1000).default(''),
      items: zLines,
      website: z.string().max(0).optional(),
    }),
  }),
  ah(async (req, res) => {
    const { website, ...b } = req.valid.body; // eslint-disable-line no-unused-vars
    const settings = await getSettings();
    const products = await Product.find({ id: { $in: b.items.map((i) => i.id) }, status: 'Active' }).lean();
    const byId = Object.fromEntries(products.map((p) => [p.id, p]));
    const items = b.items.filter((i) => byId[i.id]).map((i) => ({ id: i.id, option: byId[i.id].option?.values?.includes(i.option) ? i.option : (byId[i.id].option?.values?.[0] ?? null), qty: i.qty }));
    if (!items.length) throw ApiError.badRequest('Choose at least one product');
    const estValue = items.reduce((s, it) => s + Math.round(optionPrice(byId[it.id], it.option) * (1 - tierFor(settings.tiers, it.qty).off / 100)) * it.qty, 0);
    const e = await Enquiry.create({ ...b, items, id: 'BQ-' + (await nextSeq('enquiry', 1300)), estValue, history: [{ at: new Date(), text: `Enquiry received via ${b.source}` }] });
    await logActivity({ ip: req.ip }, 'enquiry', `Bulk enquiry ${e.id} via ${e.source}`);
    res.status(201).json({ ok: true, id: e.id });
  }),
);

/* ───────── Reviews (held for approval) ───────── */
r.post(
  '/reviews',
  formLimiter,
  honeypot,
  validate({ body: z.object({ productId: zKey, name: zReqText(60, 'Name'), role: zText(80).default(''), rating: z.coerce.number().int().min(1).max(5), text: z.string().trim().min(10, 'Write at least a few words').max(1000), phone: zPhone.optional(), website: z.string().max(0).optional() }) }),
  ah(async (req, res) => {
    const b = req.valid.body;
    if (!(await Product.exists({ id: b.productId, status: 'Active' }))) throw ApiError.badRequest('Product not found');
    const verified = b.phone ? !!(await Order.exists({ phone: b.phone, 'items.id': b.productId, status: 'Delivered' })) : false;
    await Review.create({ id: 'rv_' + randomToken(8), productId: b.productId, name: b.name, role: b.role, rating: b.rating, text: b.text, phone: b.phone ?? '', verified, status: 'Pending' });
    res.status(201).json({ ok: true, message: 'Thanks! Your review will appear after a quick check.' });
  }),
);

export default r;
