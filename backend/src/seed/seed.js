/**
 * npm run seed        → catalogue (91 products, categories, kits), storefront, settings, admin account
 * npm run seed:demo   → the above + demo customers, orders, enquiries, reviews, coupons
 * Add --fresh to wipe the collections first (refused in production).
 * Safe to re-run: existing records are left alone.
 */
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { Activity, Admin, Category, Counter, Coupon, Customer, Enquiry, InventoryLog, Kit, Media, Order, Product, Review, Setting } from '../models/index.js';
import { BCRYPT_ROUNDS, zPassword } from '../routes/admin/auth.js';
import { DEFAULT_SETTINGS } from '../services/settings.js';
import { CATEGORIES, KITS, seedProducts } from './catalog.js';
import { buildSeed } from './demo.js';

const args = new Set(process.argv.slice(2));
const demo = args.has('--demo');
const fresh = args.has('--fresh');

async function insertMissing(Model, docs, key = 'id') {
  if (!docs.length) return 0;
  const existing = new Set((await Model.find({ [key]: { $in: docs.map((d) => d[key]) } }, { [key]: 1 }).lean()).map((d) => d[key]));
  const todo = docs.filter((d) => !existing.has(d[key]));
  if (todo.length) await Model.insertMany(todo, { ordered: false });
  return todo.length;
}

async function bumpCounter(name, value) {
  await Counter.updateOne({ _id: name }, { $max: { seq: value } }, { upsert: true });
}

async function main() {
  await connectDB();

  if (fresh) {
    if (env.isProd) throw new Error('--fresh is not allowed in production');
    for (const M of [Product, Category, Kit, Customer, Order, Enquiry, Review, Coupon, InventoryLog, Activity, Setting, Counter, Media]) await M.deleteMany({});
    console.log('• wiped collections');
  }

  /* admin */
  const email = env.SEED_ADMIN_EMAIL.toLowerCase();
  if (!(await Admin.exists({ email }))) {
    const pw = zPassword.safeParse(env.SEED_ADMIN_PASSWORD);
    if (!pw.success) throw new Error(`SEED_ADMIN_PASSWORD in .env: ${pw.error.issues[0].message} (min 10 chars, letters + a number)`);
    await Admin.create({ email, name: env.SEED_ADMIN_NAME, role: 'owner', passwordHash: await bcrypt.hash(env.SEED_ADMIN_PASSWORD, BCRYPT_ROUNDS) });
    console.log(`• admin created: ${email}`);
  } else console.log(`• admin exists: ${email}`);

  /* catalogue */
  const data = demo ? buildSeed() : null;
  const products = data?.products ?? seedProducts();
  console.log(`• products: +${await insertMissing(Product, products)}`);
  console.log(`• categories: +${await insertMissing(Category, CATEGORIES)}`);
  console.log(`• kits: +${await insertMissing(Kit, KITS.map((k) => ({ ...k, items: k.items.map(([id, qty]) => ({ id, qty })) })))}`);

  /* settings + storefront */
  const sf = (data ?? buildSeed()).storefront;
  if (!(await Setting.exists({ key: 'settings' }))) await Setting.create({ key: 'settings', value: DEFAULT_SETTINGS });
  if (!(await Setting.exists({ key: 'storefront' }))) await Setting.create({ key: 'storefront', value: sf });
  console.log('• settings & storefront ready');

  if (demo) {
    console.log(`• customers: +${await insertMissing(Customer, data.customers)}`);
    console.log(`• orders: +${await insertMissing(Order, data.orders.map((o) => ({ ...o, restocked: ['Cancelled', 'Returned'].includes(o.status) })))}`);
    console.log(`• enquiries: +${await insertMissing(Enquiry, data.enquiries)}`);
    console.log(`• reviews: +${await insertMissing(Review, data.reviews)}`);
    console.log(`• coupons: +${await insertMissing(Coupon, data.coupons)}`);
    await insertMissing(InventoryLog, data.inventoryLog);
  }

  // keep generated numbers above anything that exists
  const maxNum = async (Model, re) => Math.max(0, ...(await Model.find({}, { id: 1 }).lean()).map((d) => Number(String(d.id).match(re)?.[1] ?? 0)));
  await bumpCounter('order', Math.max(26200000, await maxNum(Order, /^TG(\d+)$/)));
  await bumpCounter('enquiry', Math.max(1300, await maxNum(Enquiry, /^BQ-(\d+)$/)));
  await bumpCounter('customer', Math.max(5000, await maxNum(Customer, /^c(\d+)$/)));

  console.log('\n✓ seed complete');
  await disconnectDB();
}

main().catch(async (e) => {
  console.error('\n✖ seed failed:', e.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
