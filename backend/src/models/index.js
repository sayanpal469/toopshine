import mongoose from 'mongoose';

const { Schema } = mongoose;

/** Every model exposes its own string `id` (slug / order number) — Mongo's _id and __v stay internal. */
function publicJSON(schema, hidden = []) {
  schema.set('toJSON', {
    virtuals: false,
    versionKey: false,
    transform: (_doc, ret) => {
      delete ret._id;
      for (const h of hidden) delete ret[h];
      return ret;
    },
  });
}

const opts = { timestamps: true, strict: 'throw' };

/* ───────── Admin ───────── */
const AdminSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, enum: ['owner', 'manager'], default: 'owner' },
    passwordHash: { type: String, required: true, select: false },
    passwordChangedAt: Date,
    active: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
    failedLogins: { type: Number, default: 0 },
    lockUntil: Date,
    lastLoginAt: Date,
    lastLoginIp: String,
    totpEnabled: { type: Boolean, default: false },
    totpSecretEnc: { type: String, select: false },
    totpPendingEnc: { type: String, select: false },
    totpLastStep: { type: Number, select: false },
  },
  opts,
);
publicJSON(AdminSchema, ['passwordHash', 'totpSecretEnc', 'totpPendingEnc', 'totpLastStep', 'failedLogins', 'lockUntil', 'tokenVersion']);
AdminSchema.set('toJSON', {
  versionKey: false,
  transform: (_d, r) => ({ id: String(r._id), email: r.email, name: r.name, role: r.role, totpEnabled: !!r.totpEnabled, lastLoginAt: r.lastLoginAt, createdAt: r.createdAt }),
});

/* ───────── Catalogue ───────── */
const OptionSchema = new Schema({ label: { type: String, maxlength: 40 }, values: [{ type: String, maxlength: 60 }], flat: { type: Boolean, default: false } }, { _id: false });

const ProductSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    desc: { type: String, default: '', maxlength: 400 },
    category: { type: String, required: true, index: true },
    images: [{ type: String, maxlength: 500 }],
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, default: 0, min: 0 },
    cost: { type: Number, default: 0, min: 0 },
    stock: { type: Number, default: 0, min: 0 },
    lowStockAt: { type: Number, default: 20, min: 0 },
    unit: { type: String, enum: ['pc', 'pair', 'dozen'], default: 'pc' },
    badges: [{ type: String, maxlength: 30 }],
    option: { type: OptionSchema, default: null },
    features: [{ type: String, maxlength: 160 }],
    idealFor: [{ type: String, maxlength: 60 }],
    hsn: { type: String, default: '9603', maxlength: 8 },
    gst: { type: Number, enum: [0, 5, 12, 18, 28], default: 18 },
    weight: { type: Number, default: 0.5, min: 0 },
    status: { type: String, enum: ['Active', 'Draft', 'Archived'], default: 'Draft', index: true },
    featured: { type: Boolean, default: false },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviews: { type: Number, default: 0, min: 0 },
    seoTitle: { type: String, default: '', maxlength: 80 },
    seoDescription: { type: String, default: '', maxlength: 180 },
  },
  opts,
);
publicJSON(ProductSchema);

const CategorySchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, maxlength: 80 },
    short: { type: String, default: '', maxlength: 40 },
    blurb: { type: String, default: '', maxlength: 200 },
    image: { type: String, default: '', maxlength: 500 },
    tint: { type: String, default: '#e3edf7', match: /^#[0-9a-f]{6}$/i },
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  opts,
);
publicJSON(CategorySchema);

const KitSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, maxlength: 100 },
    tagline: { type: String, default: '', maxlength: 200 },
    image: { type: String, default: '', maxlength: 500 },
    items: [new Schema({ id: String, qty: { type: Number, min: 1 } }, { _id: false })],
    off: { type: Number, default: 0, min: 0, max: 60 },
    active: { type: Boolean, default: true },
  },
  opts,
);
publicJSON(KitSchema);

/* ───────── Customers & orders ───────── */
const AddressSchema = new Schema({ line: { type: String, maxlength: 200 }, city: { type: String, maxlength: 60 }, state: { type: String, maxlength: 60 }, pin: { type: String, maxlength: 6 } }, { _id: false });

const CustomerSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, maxlength: 80 },
    phone: { type: String, required: true, unique: true, match: /^\d{10}$/ },
    email: { type: String, default: '', maxlength: 160 },
    type: { type: String, enum: ['Retail', 'Business'], default: 'Retail' },
    company: { type: String, default: '', maxlength: 120 },
    gstin: { type: String, default: '', maxlength: 15 },
    address: { type: AddressSchema, default: () => ({}) },
    status: { type: String, enum: ['Active', 'Blocked'], default: 'Active' },
    notes: { type: String, default: '', maxlength: 1000 },
    tags: [{ type: String, maxlength: 40 }],
  },
  opts,
);
publicJSON(CustomerSchema);

const LineSchema = new Schema(
  {
    id: String,
    code: String,
    name: String,
    image: String,
    option: { type: String, default: null },
    qty: { type: Number, min: 1 },
    unit: String,
    price: { type: Number, min: 0 },
    total: { type: Number, min: 0 },
    hsn: String,
  },
  { _id: false },
);
const EventSchema = new Schema({ status: String, at: { type: Date, default: Date.now }, note: { type: String, default: '' } }, { _id: false });

const OrderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    customerId: { type: String, index: true },
    name: String,
    phone: { type: String, index: true },
    email: String,
    company: { type: String, default: '' },
    gstin: { type: String, default: '' },
    address: AddressSchema,
    items: [LineSchema],
    subtotal: Number,
    shipping: Number,
    discount: { type: Number, default: 0 },
    coupon: { type: String, default: '' },
    gst: Number,
    total: Number,
    pay: { type: String, enum: ['upi', 'card', 'net', 'cod'] },
    payStatus: { type: String, enum: ['Paid', 'Pending', 'Refunded', 'Failed'], default: 'Pending' },
    status: { type: String, enum: ['Placed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered', 'Cancelled', 'Returned'], default: 'Placed', index: true },
    timeline: [EventSchema],
    courier: { type: String, default: '' },
    awb: { type: String, default: '' },
    notes: { type: String, default: '', maxlength: 1000 },
    source: { type: String, enum: ['Website', 'WhatsApp', 'Phone', 'Admin'], default: 'Website' },
    refund: { type: Number, default: 0 },
    restocked: { type: Boolean, default: false },
    enquiryId: { type: String, default: '' },
    /** online payment (Razorpay). Only the server writes these. */
    payment: {
      provider: { type: String, enum: ['razorpay', 'manual', ''], default: '' },
      rzpOrderId: { type: String, default: '' },
      rzpPaymentId: { type: String, default: '' },
      method: { type: String, default: '' },
      paidAt: Date,
      attempts: { type: Number, default: 0 },
      lastError: { type: String, default: '' },
      expiresAt: Date,
    },
    refunds: [new Schema({ id: String, amount: Number, status: String, at: { type: Date, default: Date.now }, by: String }, { _id: false })],
  },
  opts,
);
OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ 'payment.rzpOrderId': 1 }, { sparse: true });
OrderSchema.index({ payStatus: 1, 'payment.expiresAt': 1 });
publicJSON(OrderSchema, ['restocked']);

/** Every Razorpay webhook event id we processed — makes webhooks idempotent (Razorpay retries). */
const PaymentEventSchema = new Schema({ _id: String, event: String, orderId: String, at: { type: Date, default: Date.now } }, { versionKey: false });
PaymentEventSchema.index({ at: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 60 });

const EnquirySchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: String,
    company: { type: String, default: '' },
    phone: String,
    email: { type: String, default: '' },
    city: { type: String, default: '' },
    source: { type: String, enum: ['WhatsApp', 'Bulk form', 'Phone', 'Email'], default: 'Bulk form' },
    items: [new Schema({ id: String, option: { type: String, default: null }, qty: Number }, { _id: false })],
    message: { type: String, default: '', maxlength: 1000 },
    status: { type: String, enum: ['New', 'Contacted', 'Quoted', 'Won', 'Lost'], default: 'New', index: true },
    quote: { type: Number, default: 0 },
    estValue: { type: Number, default: 0 },
    notes: { type: String, default: '', maxlength: 2000 },
    followUp: { type: Date, default: null },
    history: [new Schema({ at: { type: Date, default: Date.now }, text: String }, { _id: false })],
    orderId: { type: String, default: '' },
  },
  opts,
);
EnquirySchema.index({ createdAt: -1 });
publicJSON(EnquirySchema);

const ReviewSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    productId: { type: String, index: true },
    name: { type: String, maxlength: 60 },
    role: { type: String, default: '', maxlength: 80 },
    rating: { type: Number, min: 1, max: 5 },
    text: { type: String, maxlength: 1000 },
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending', index: true },
    featured: { type: Boolean, default: false },
    verified: { type: Boolean, default: false },
    reply: { type: String, default: '', maxlength: 1000 },
    phone: { type: String, default: '' },
  },
  opts,
);
publicJSON(ReviewSchema);

const CouponSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    code: { type: String, required: true, unique: true, uppercase: true, match: /^[A-Z0-9]{3,16}$/ },
    type: { type: String, enum: ['percent', 'flat', 'shipping'], required: true },
    value: { type: Number, default: 0, min: 0 },
    minOrder: { type: Number, default: 0, min: 0 },
    maxDiscount: { type: Number, default: 0, min: 0 },
    limit: { type: Number, default: 0, min: 0 },
    used: { type: Number, default: 0, min: 0 },
    perCustomer: { type: Number, default: 0, min: 0 },
    expires: Date,
    active: { type: Boolean, default: true },
    description: { type: String, default: '', maxlength: 200 },
  },
  opts,
);
publicJSON(CouponSchema);

/* ───────── Logs, settings, media ───────── */
const InventoryLogSchema = new Schema({ id: { type: String, required: true, unique: true }, productId: { type: String, index: true }, delta: Number, reason: String, at: { type: Date, default: Date.now }, by: String }, { strict: 'throw' });
InventoryLogSchema.index({ at: -1 });
publicJSON(InventoryLogSchema);

const ActivitySchema = new Schema({ id: { type: String, required: true, unique: true }, at: { type: Date, default: Date.now }, type: String, text: String, by: String, ip: String }, { strict: 'throw' });
ActivitySchema.index({ at: -1 });
publicJSON(ActivitySchema, ['ip']);

const SettingSchema = new Schema({ key: { type: String, required: true, unique: true }, value: Schema.Types.Mixed }, { timestamps: true, minimize: false });

const CounterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false });

const MediaSchema = new Schema(
  { key: { type: String, required: true, unique: true }, contentType: String, size: Number, data: Buffer, originalName: String, uploadedBy: String },
  { timestamps: true },
);

export const Admin = mongoose.model('Admin', AdminSchema);
export const Product = mongoose.model('Product', ProductSchema);
export const Category = mongoose.model('Category', CategorySchema);
export const Kit = mongoose.model('Kit', KitSchema);
export const Customer = mongoose.model('Customer', CustomerSchema);
export const Order = mongoose.model('Order', OrderSchema);
export const Enquiry = mongoose.model('Enquiry', EnquirySchema);
export const Review = mongoose.model('Review', ReviewSchema);
export const Coupon = mongoose.model('Coupon', CouponSchema);
export const InventoryLog = mongoose.model('InventoryLog', InventoryLogSchema);
export const Activity = mongoose.model('Activity', ActivitySchema);
export const Setting = mongoose.model('Setting', SettingSchema);
export const Counter = mongoose.model('Counter', CounterSchema);
export const Media = mongoose.model('Media', MediaSchema);
export const PaymentEvent = mongoose.model('PaymentEvent', PaymentEventSchema);

/** Atomic sequence for human-readable numbers (orders, enquiries). */
export async function nextSeq(name, start) {
  await Counter.updateOne({ _id: name }, { $setOnInsert: { seq: start } }, { upsert: true });
  const c = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { new: true });
  return c.seq;
}
