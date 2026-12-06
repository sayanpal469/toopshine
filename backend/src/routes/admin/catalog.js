import { Router } from 'express';
import { z } from 'zod';
import { validate, zIds, zImage, zKey, zKeyParam, zMoney, zReqText, zSlug, zText } from '../../middleware/validate.js';
import { Category, InventoryLog, Kit, Product } from '../../models/index.js';
import { logActivity } from '../../services/audit.js';
import { imageUpload, saveImage } from '../../services/media.js';
import { ApiError, ah } from '../../utils/ApiError.js';
import { randomToken, slugify } from '../../utils/helpers.js';

const r = Router();

/* ───────── Products ───────── */
const zProduct = z.object({
  id: zSlug.optional(),
  code: z.string().trim().toUpperCase().min(2).max(24).regex(/^[A-Z0-9-]+$/, 'SKU: letters, numbers and dashes'),
  name: zReqText(160, 'Name'),
  desc: zText(400).default(''),
  category: zKey,
  images: z.array(zImage).max(8).default([]),
  price: zMoney.refine((v) => v > 0, 'Set a selling price'),
  mrp: zMoney.default(0),
  cost: zMoney.default(0),
  stock: z.coerce.number().int().min(0).max(1_000_000).default(0),
  lowStockAt: z.coerce.number().int().min(0).max(100_000).default(20),
  unit: z.enum(['pc', 'pair', 'dozen']).default('pc'),
  badges: z.array(z.enum(['BESTSELLER', 'NEW', 'ECO', 'HOSPITAL GRADE'])).max(4).default([]),
  option: z
    .object({ label: zReqText(40, 'Option name'), values: z.array(zReqText(60)).min(1, 'Add at least one option value').max(20), flat: z.boolean().default(false) })
    .nullable()
    .default(null),
  features: z.array(zReqText(160)).max(10).default([]),
  idealFor: z.array(zReqText(60)).max(12).default([]),
  hsn: z.string().trim().regex(/^\d{4,8}$/, 'HSN: 4–8 digits').default('9603'),
  gst: z.union([z.literal(0), z.literal(5), z.literal(12), z.literal(18), z.literal(28)]).default(18),
  weight: z.coerce.number().min(0).max(1000).default(0.5),
  status: z.enum(['Active', 'Draft', 'Archived']).default('Draft'),
  featured: z.boolean().default(false),
  seoTitle: zText(80).default(''),
  seoDescription: zText(180).default(''),
});

async function assertCategory(id) {
  if (!(await Category.exists({ id }))) throw ApiError.badRequest('Choose an existing category');
}

r.post(
  '/products',
  validate({ body: zProduct }),
  ah(async (req, res) => {
    const b = req.valid.body;
    await assertCategory(b.category);
    if (b.mrp && b.mrp < b.price) throw ApiError.badRequest('MRP should be at least the selling price');
    const id = b.id || slugify(b.code) || slugify(b.name);
    if (await Product.exists({ $or: [{ id }, { code: b.code }] })) throw ApiError.conflict('Another product uses this SKU', { code: 'DUPLICATE' });
    const p = await Product.create({ ...b, id, mrp: b.mrp || b.price });
    if (p.stock) await InventoryLog.create({ id: 'iv_' + randomToken(9), productId: p.id, delta: p.stock, reason: 'Opening stock', by: req.admin.name });
    await logActivity(req, 'product', `Created product ${p.name}`);
    res.status(201).json({ product: p });
  }),
);

r.put(
  '/products/:id',
  validate({ params: zKeyParam, body: zProduct.omit({ id: true, stock: true }) }),
  ah(async (req, res) => {
    const b = req.valid.body;
    await assertCategory(b.category);
    if (b.mrp && b.mrp < b.price) throw ApiError.badRequest('MRP should be at least the selling price');
    if (await Product.exists({ code: b.code, id: { $ne: req.valid.params.id } })) throw ApiError.conflict('Another product uses this SKU', { code: 'DUPLICATE' });
    // stock is intentionally not editable here — it changes only through /stock (logged)
    const p = await Product.findOneAndUpdate({ id: req.valid.params.id }, { $set: { ...b, mrp: b.mrp || b.price } }, { new: true, runValidators: true });
    if (!p) throw ApiError.notFound('Product not found');
    await logActivity(req, 'product', `Updated product ${p.name}`);
    res.json({ product: p });
  }),
);

r.post(
  '/products/bulk',
  validate({ body: z.discriminatedUnion('action', [z.object({ action: z.literal('status'), ids: zIds, status: z.enum(['Active', 'Draft', 'Archived']) }), z.object({ action: z.literal('delete'), ids: zIds })]) }),
  ah(async (req, res) => {
    const { action, ids, status } = req.valid.body;
    if (action === 'status') {
      await Product.updateMany({ id: { $in: ids } }, { $set: { status } });
      await logActivity(req, 'product', `${ids.length} product${ids.length > 1 ? 's' : ''} set to ${status}`);
    } else {
      await Product.deleteMany({ id: { $in: ids } });
      await logActivity(req, 'product', `Deleted ${ids.length} product${ids.length > 1 ? 's' : ''}`);
    }
    res.json({ ok: true });
  }),
);

r.post(
  '/products/:id/duplicate',
  validate({ params: zKeyParam }),
  ah(async (req, res) => {
    const src = await Product.findOne({ id: req.valid.params.id }).lean();
    if (!src) throw ApiError.notFound('Product not found');
    const tag = randomToken(3).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
    const { _id, createdAt, updatedAt, __v, ...rest } = src; // eslint-disable-line no-unused-vars
    const copy = await Product.create({ ...rest, id: `${src.id}-copy-${tag.toLowerCase()}`, code: `${src.code}-${tag}`.slice(0, 24), name: `${src.name} (copy)`.slice(0, 160), status: 'Draft', stock: 0 });
    await logActivity(req, 'product', `Duplicated ${src.name}`);
    res.status(201).json({ product: copy });
  }),
);

r.post(
  '/products/:id/stock',
  validate({ params: zKeyParam, body: z.object({ delta: z.coerce.number().int().min(-1_000_000).max(1_000_000).refine((v) => v !== 0, 'Change cannot be 0'), reason: zReqText(80, 'Reason') }) }),
  ah(async (req, res) => {
    const { delta, reason } = req.valid.body;
    // atomic and never below zero
    const p = await Product.findOneAndUpdate({ id: req.valid.params.id, ...(delta < 0 ? { stock: { $gte: -delta } } : {}) }, { $inc: { stock: delta } }, { new: true });
    if (!p) {
      if (!(await Product.exists({ id: req.valid.params.id }))) throw ApiError.notFound('Product not found');
      throw ApiError.badRequest('Not enough stock to remove that many');
    }
    const entry = await InventoryLog.create({ id: 'iv_' + randomToken(9), productId: p.id, delta, reason, by: req.admin.name });
    await logActivity(req, 'stock', `Stock ${delta > 0 ? '+' : ''}${delta} × ${p.name} (${reason})`);
    res.json({ product: p, entry });
  }),
);

r.get(
  '/inventory-log',
  ah(async (_req, res) => {
    res.json({ data: await InventoryLog.find().sort({ at: -1 }).limit(1000) });
  }),
);

/* ───────── Categories ───────── */
const zCategory = z.object({
  name: zReqText(80, 'Name'),
  short: zText(40).default(''),
  blurb: zText(200).default(''),
  image: zImage.default(''),
  tint: z.string().regex(/^#[0-9a-f]{6}$/i).default('#e3edf7'),
  visible: z.boolean().default(true),
  order: z.coerce.number().int().min(0).max(1000).optional(),
});

r.put(
  '/categories/:id',
  validate({ params: z.object({ id: zSlug }), body: zCategory }),
  ah(async (req, res) => {
    const id = req.valid.params.id;
    const order = req.valid.body.order ?? (await Category.countDocuments()) + 1;
    const c = await Category.findOneAndUpdate({ id }, { $set: { ...req.valid.body, order }, $setOnInsert: { id } }, { new: true, upsert: true, runValidators: true });
    await logActivity(req, 'product', `Saved category ${c.name}`);
    res.json({ category: c });
  }),
);

r.post(
  '/categories/reorder',
  validate({ body: z.object({ ids: zIds }) }),
  ah(async (req, res) => {
    await Category.bulkWrite(req.valid.body.ids.map((id, i) => ({ updateOne: { filter: { id }, update: { $set: { order: i + 1 } } } })));
    await logActivity(req, 'product', 'Reordered categories');
    res.json({ ok: true });
  }),
);

r.delete(
  '/categories/:id',
  validate({ params: zKeyParam }),
  ah(async (req, res) => {
    const count = await Product.countDocuments({ category: req.valid.params.id });
    if (count) throw ApiError.conflict(`Move the ${count} products in this category first`);
    await Category.deleteOne({ id: req.valid.params.id });
    await logActivity(req, 'product', `Deleted category ${req.valid.params.id}`);
    res.json({ ok: true });
  }),
);

/* ───────── Kits ───────── */
const zKit = z.object({
  name: zReqText(100, 'Name'),
  tagline: zText(200).default(''),
  image: zImage.default(''),
  items: z.array(z.object({ id: zKey, qty: z.coerce.number().int().min(1).max(10_000) })).min(1, 'Add at least one product').max(30),
  off: z.coerce.number().int().min(0).max(60),
  active: z.boolean().default(true),
});

r.put(
  '/kits/:id',
  validate({ params: z.object({ id: zSlug }), body: zKit }),
  ah(async (req, res) => {
    const ids = req.valid.body.items.map((i) => i.id);
    if ((await Product.countDocuments({ id: { $in: ids } })) !== new Set(ids).size) throw ApiError.badRequest('A product in this kit does not exist');
    const k = await Kit.findOneAndUpdate({ id: req.valid.params.id }, { $set: req.valid.body, $setOnInsert: { id: req.valid.params.id } }, { new: true, upsert: true, runValidators: true });
    await logActivity(req, 'product', `Saved kit ${k.name}`);
    res.json({ kit: k });
  }),
);

r.delete(
  '/kits/:id',
  validate({ params: zKeyParam }),
  ah(async (req, res) => {
    await Kit.deleteOne({ id: req.valid.params.id });
    await logActivity(req, 'product', `Deleted kit ${req.valid.params.id}`);
    res.json({ ok: true });
  }),
);

/* ───────── Media ───────── */
r.post(
  '/media',
  imageUpload.array('files', 8),
  ah(async (req, res) => {
    if (!req.files?.length) throw ApiError.badRequest('No file uploaded');
    const out = [];
    for (const f of req.files) out.push(await saveImage(f, req.admin.email));
    res.status(201).json({ files: out });
  }),
);

export default r;
