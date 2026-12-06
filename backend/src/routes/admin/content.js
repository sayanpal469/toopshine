import { Router } from 'express';
import { env } from '../../config/env.js';
import { z } from 'zod';
import { validate, zDate, zEmail, zIds, zImage, zKey, zKeyParam, zLink, zMoney, zReqText, zText } from '../../middleware/validate.js';
import { Activity, Category, Coupon, Customer, Enquiry, InventoryLog, Kit, Order, Product, Review } from '../../models/index.js'; // eslint-disable-line no-unused-vars
import { logActivity } from '../../services/audit.js';
import { getSettings, getStorefront, saveSettingsSection, saveStorefront } from '../../services/settings.js';
import { ApiError, ah } from '../../utils/ApiError.js';
import { randomToken } from '../../utils/helpers.js';

const r = Router();

/** Everything the admin needs on sign-in, in one round trip. */
r.get(
  '/bootstrap',
  ah(async (_req, res) => {
    const [products, categories, kits, customers, orders, enquiries, reviews, coupons, inventoryLog, activity, settings, storefront] = await Promise.all([
      Product.find().sort({ code: 1 }),
      Category.find().sort({ order: 1 }),
      Kit.find(),
      Customer.find().sort({ createdAt: -1 }).limit(5000),
      Order.find().sort({ createdAt: -1 }).limit(2000),
      Enquiry.find().sort({ createdAt: -1 }).limit(2000),
      Review.find().sort({ createdAt: -1 }).limit(2000),
      Coupon.find().sort({ createdAt: -1 }),
      InventoryLog.find().sort({ at: -1 }).limit(1000),
      Activity.find().sort({ at: -1 }).limit(300),
      getSettings(),
      getStorefront(),
    ]);
    res.json({ products, categories, kits, customers, orders, enquiries, reviews, coupons, inventoryLog, activity, settings, storefront, gateway: env.razorpay ? { provider: 'Razorpay', mode: env.razorpay.mode, keyId: env.razorpay.keyId, webhook: '/api/v1/webhooks/razorpay', timeoutMinutes: env.PAYMENT_TIMEOUT_MINUTES } : null });
  }),
);

r.get('/activity', ah(async (_req, res) => res.json({ data: await Activity.find().sort({ at: -1 }).limit(300) })));

/* ───────── Reviews ───────── */
r.post(
  '/reviews/bulk',
  validate({ body: z.discriminatedUnion('action', [z.object({ action: z.literal('status'), ids: zIds, status: z.enum(['Pending', 'Approved', 'Rejected']) }), z.object({ action: z.literal('delete'), ids: zIds })]) }),
  ah(async (req, res) => {
    const { action, ids, status } = req.valid.body;
    if (action === 'status') await Review.updateMany({ id: { $in: ids } }, { $set: { status, ...(status !== 'Approved' ? { featured: false } : {}) } });
    else await Review.deleteMany({ id: { $in: ids } });
    await logActivity(req, 'review', action === 'status' ? `${ids.length} review${ids.length > 1 ? 's' : ''} ${status.toLowerCase()}` : `Deleted ${ids.length} review${ids.length > 1 ? 's' : ''}`);
    res.json({ ok: true });
  }),
);

r.patch(
  '/reviews/:id',
  validate({ params: zKeyParam, body: z.object({ reply: zText(1000).optional(), featured: z.boolean().optional() }) }),
  ah(async (req, res) => {
    const rv = await Review.findOne({ id: req.valid.params.id });
    if (!rv) throw ApiError.notFound('Review not found');
    if (req.valid.body.featured && rv.status !== 'Approved') throw ApiError.badRequest('Approve the review before featuring it');
    Object.assign(rv, req.valid.body);
    await rv.save();
    res.json({ review: rv });
  }),
);

/* ───────── Coupons ───────── */
const zCoupon = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,16}$/, 'Code: 3–16 letters or numbers'),
    type: z.enum(['percent', 'flat', 'shipping']),
    value: zMoney.default(0),
    minOrder: zMoney.default(0),
    maxDiscount: zMoney.default(0),
    limit: z.coerce.number().int().min(0).max(1_000_000).default(0),
    perCustomer: z.coerce.number().int().min(0).max(1000).default(0),
    expires: zDate,
    active: z.boolean().default(true),
    description: zText(200).default(''),
  })
  .refine((c) => c.type !== 'percent' || (c.value > 0 && c.value <= 90), { message: 'Percent must be 1–90', path: ['value'] })
  .refine((c) => c.type !== 'flat' || c.value > 0, { message: 'Set a discount value', path: ['value'] });

r.post(
  '/coupons',
  validate({ body: zCoupon }),
  ah(async (req, res) => {
    const c = await Coupon.create({ ...req.valid.body, id: 'cp_' + randomToken(6), used: 0 });
    await logActivity(req, 'coupon', `Created coupon ${c.code}`);
    res.status(201).json({ coupon: c });
  }),
);

r.put(
  '/coupons/:id',
  validate({ params: zKeyParam, body: zCoupon }),
  ah(async (req, res) => {
    if (await Coupon.exists({ code: req.valid.body.code, id: { $ne: req.valid.params.id } })) throw ApiError.conflict('That code already exists', { code: 'DUPLICATE' });
    const c = await Coupon.findOneAndUpdate({ id: req.valid.params.id }, { $set: req.valid.body }, { new: true, runValidators: true });
    if (!c) throw ApiError.notFound('Coupon not found');
    await logActivity(req, 'coupon', `Saved coupon ${c.code}`);
    res.json({ coupon: c });
  }),
);

r.delete(
  '/coupons/:id',
  validate({ params: zKeyParam }),
  ah(async (req, res) => {
    const c = await Coupon.findOneAndDelete({ id: req.valid.params.id });
    if (c) await logActivity(req, 'coupon', `Deleted coupon ${c.code}`);
    res.json({ ok: true });
  }),
);

/* ───────── Storefront ───────── */
const zStorefront = z
  .object({
    announcements: z.array(z.object({ id: zKey, text: zReqText(120), active: z.boolean() })).max(10),
    heroSlides: z
      .array(
        z.object({
          id: zKey,
          eyebrow: zText(60),
          title: zReqText(60, 'Headline'),
          script: zText(60),
          body: zText(240),
          tags: z.array(zReqText(30)).max(6),
          ctaLabel: zReqText(30, 'Button label'),
          ctaLink: zLink,
          image: zImage,
          active: z.boolean(),
        }),
      )
      .min(1, 'Keep at least one hero slide')
      .max(8),
    industries: z.array(z.object({ id: zKey, name: zReqText(60), script: zText(30), image: zImage, cats: z.array(zKey).max(10) })).max(12),
    stats: z.array(z.object({ id: zKey, value: zReqText(12), label: zReqText(40) })).max(8),
  })
  .partial();

r.put(
  '/storefront',
  validate({ body: zStorefront }),
  ah(async (req, res) => {
    const storefront = await saveStorefront(req.valid.body);
    await logActivity(req, 'content', `Storefront updated: ${Object.keys(req.valid.body).join(', ')}`);
    res.json({ storefront });
  }),
);

/* ───────── Settings (one strict schema per section) ───────── */
const SECTIONS = {
  store: z.object({
    name: zReqText(60),
    tagline: zText(120),
    phone: zText(30),
    whatsapp: z.string().regex(/^\d{10,15}$/, 'WhatsApp: digits only, with country code'),
    email: zEmail,
    address: zText(300),
    gstin: z.union([z.string().trim().toUpperCase().regex(/^\d{2}[A-Z0-9]{13}$/), z.literal('')]),
    legalName: zText(120),
    catalogue: z.string().trim().max(300).refine((v) => v === '' || /^\/[\w\-./]+$/.test(v) || /^https:\/\//.test(v), 'Use a site path or https link'),
  }),
  shipping: z.object({
    freeAbove: zMoney,
    flatRate: zMoney.refine((v) => v <= 5000),
    codEnabled: z.boolean(),
    codLimit: zMoney,
    codFee: zMoney.refine((v) => v <= 1000),
    sameDayCutoff: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    sameDayCities: z.array(zReqText(40)).max(30),
    dispatchDays: z.coerce.number().int().min(0).max(30),
  }),
  tax: z.object({ inclusive: z.boolean(), defaultGst: z.union([z.literal(5), z.literal(12), z.literal(18), z.literal(28)]), invoicePrefix: z.string().trim().max(20).regex(/^[\w/-]*$/), showHsn: z.boolean() }),
  tiers: z
    .array(z.object({ min: z.coerce.number().int().min(1).max(100_000), off: z.coerce.number().min(0).max(59) }))
    .min(1)
    .max(6)
    .refine((t) => {
      const s = [...t].sort((a, b) => a.min - b.min);
      return s[0].min === 1 && s[0].off === 0 && s.every((x, i) => i === 0 || x.min > s[i - 1].min);
    }, 'Tiers must start at 1 (0% off) and increase in quantity')
    .transform((t) => [...t].sort((a, b) => a.min - b.min)),
  payments: z.object({ upi: z.boolean(), card: z.boolean(), net: z.boolean(), cod: z.boolean(), gateway: zText(30), mode: z.enum(['Test', 'Live']) }),
  notifications: z.object({ newOrder: z.boolean(), lowStock: z.boolean(), newEnquiry: z.boolean(), newReview: z.boolean(), dailySummary: z.boolean(), email: zEmail, whatsappAlerts: z.boolean() }),
};

r.put(
  '/settings/:section',
  (req, res, next) => {
    const section = String(req.params.section);
    if (!Object.hasOwn(SECTIONS, section)) return next(ApiError.notFound('Unknown settings section'));
    validate({ body: SECTIONS[section] })(req, res, next);
  },
  ah(async (req, res) => {
    const settings = await saveSettingsSection(req.params.section, req.valid.body);
    await logActivity(req, 'settings', `Settings updated: ${req.params.section}`);
    res.json({ settings });
  }),
);

export default r;
