/**
 * End-to-end API + security tests against a real MongoDB.
 *   TEST_MONGODB_URI=mongodb://127.0.0.1:27017/teamgenix_test npm test
 * The test database is wiped at the start and the end.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/teamgenix_test';
process.env.JWT_ADMIN_SECRET = crypto.randomBytes(48).toString('base64url');
process.env.DATA_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
process.env.API_PUBLIC_URL = 'http://localhost:5000';
process.env.LOGIN_MAX_ATTEMPTS = '3';
process.env.LOG_LEVEL = 'silent';

if (!/test/i.test(process.env.MONGODB_URI)) throw new Error('Refusing to run: TEST_MONGODB_URI must point at a database with "test" in its name');

const { default: bcrypt } = await import('bcryptjs');
const { default: jwt } = await import('jsonwebtoken');
const { default: mongoose } = await import('mongoose');
const { authenticator } = await import('otplib');
const { createApp } = await import('../src/app.js');
const { connectDB } = await import('../src/config/db.js');
const M = await import('../src/models/index.js');
const { seedProducts, CATEGORIES } = await import('../src/seed/catalog.js');
const { DEFAULT_SETTINGS, clearSettingsCache } = await import('../src/services/settings.js');

let server, base, token;
const PASSWORD = 'Correct horse 42';
const ORIGIN = 'http://localhost:5173';

async function call(path, { method = 'GET', body, auth, headers = {}, raw } = {}) {
  const h = { Origin: ORIGIN, ...headers };
  if (body !== undefined && !raw) h['Content-Type'] = 'application/json';
  if (auth) h.Authorization = `Bearer ${auth}`;
  const res = await fetch(base + path, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not json */
  }
  return { status: res.status, body: json, headers: res.headers, text };
}
const admin = (p, o = {}) => call('/api/v1/admin' + p, { ...o, auth: o.auth ?? token });
const pub = (p, o) => call('/api/v1/public' + p, o);

const checkout = (items, extra = {}) => ({
  name: 'Test Buyer',
  phone: '9876543210',
  email: 'buyer@example.com',
  address: { line: '12 Park Street', pin: '700016', city: 'Kolkata', state: 'West Bengal' },
  pay: 'upi',
  items,
  ...extra,
});

before(async () => {
  await connectDB();
  await mongoose.connection.db.dropDatabase();
  await M.Admin.create({ email: 'owner@test.in', name: 'Owner', passwordHash: await bcrypt.hash(PASSWORD, 4) });
  await M.Product.insertMany(seedProducts().slice(0, 20));
  await M.Category.insertMany(CATEGORIES);
  await M.Setting.create({ key: 'settings', value: DEFAULT_SETTINGS });
  await M.Setting.create({ key: 'storefront', value: { announcements: [], heroSlides: [], industries: [], stats: [] } });
  clearSettingsCache();
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server?.close();
  await mongoose.connection.db?.dropDatabase();
  await mongoose.disconnect();
});

describe('auth', () => {
  test('wrong password → 401 with a generic message', async () => {
    const r = await call('/api/v1/admin/auth/login', { method: 'POST', body: { email: 'owner@test.in', password: 'nope' } });
    assert.equal(r.status, 401);
    assert.equal(r.body.error.message, 'Email or password is incorrect');
  });

  test('unknown email gives the same answer (no user enumeration)', async () => {
    const r = await call('/api/v1/admin/auth/login', { method: 'POST', body: { email: 'ghost@test.in', password: 'whatever' } });
    assert.equal(r.status, 401);
    assert.equal(r.body.error.message, 'Email or password is incorrect');
  });

  test('NoSQL operator in login body is rejected', async () => {
    const r = await call('/api/v1/admin/auth/login', { method: 'POST', body: { email: { $gt: '' }, password: { $gt: '' } } });
    assert.equal(r.status, 422);
  });

  test('correct password → token, /me works', async () => {
    const r = await call('/api/v1/admin/auth/login', { method: 'POST', body: { email: 'OWNER@test.in', password: PASSWORD } });
    assert.equal(r.status, 200);
    assert.ok(r.body.token);
    assert.equal(r.body.admin.passwordHash, undefined);
    token = r.body.token;
    const me = await admin('/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.admin.email, 'owner@test.in');
  });

  test('admin routes refuse missing / forged / alg=none / wrong-secret tokens', async () => {
    assert.equal((await call('/api/v1/admin/bootstrap')).status, 401);
    assert.equal((await admin('/bootstrap', { auth: token.slice(0, -3) + 'abc' })).status, 401);
    const [h, p] = token.split('.');
    const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url') + '.' + p + '.';
    assert.equal((await admin('/bootstrap', { auth: none })).status, 401);
    const other = jwt.sign(JSON.parse(Buffer.from(p, 'base64url')), 'some-other-secret-that-is-long-enough!!');
    assert.equal((await admin('/bootstrap', { auth: other })).status, 401);
    assert.ok(h);
  });

  test('account locks after repeated failures, even for the right password', async () => {
    await M.Admin.create({ email: 'lock@test.in', name: 'Lock', passwordHash: await bcrypt.hash(PASSWORD, 4) });
    for (let i = 0; i < 3; i++) await call('/api/v1/admin/auth/login', { method: 'POST', body: { email: 'lock@test.in', password: 'bad' } });
    const r = await call('/api/v1/admin/auth/login', { method: 'POST', body: { email: 'lock@test.in', password: PASSWORD } });
    assert.equal(r.status, 423);
  });

  test('password change signs out old tokens', async () => {
    const weak = await admin('/auth/password', { method: 'POST', body: { current: PASSWORD, next: 'short' } });
    assert.equal(weak.status, 422);
    const r = await admin('/auth/password', { method: 'POST', body: { current: PASSWORD, next: 'Another strong 99' } });
    assert.equal(r.status, 200);
    assert.equal((await admin('/auth/me')).status, 401, 'old token must die');
    token = r.body.token;
    assert.equal((await admin('/auth/me')).status, 200);
  });

  test('2FA: setup → enable → login needs code → code cannot be replayed', async () => {
    const s = await admin('/auth/2fa/setup', { method: 'POST' });
    assert.equal(s.status, 200);
    const stored = await M.Admin.findOne({ email: 'owner@test.in' }).select('+totpPendingEnc').lean();
    assert.ok(stored.totpPendingEnc && !stored.totpPendingEnc.includes(s.body.secret), 'secret encrypted at rest');
    const en = await admin('/auth/2fa/enable', { method: 'POST', body: { code: authenticator.generate(s.body.secret) } });
    assert.equal(en.status, 200);
    token = en.body.token;

    const l = await call('/api/v1/admin/auth/login', { method: 'POST', body: { email: 'owner@test.in', password: 'Another strong 99' } });
    assert.equal(l.body.twoFactor, true);
    assert.equal(l.body.token, undefined, 'no session before the code');
    // the ticket is not a session token
    assert.equal((await admin('/bootstrap', { auth: l.body.ticket })).status, 401);
    const bad = await call('/api/v1/admin/auth/2fa', { method: 'POST', body: { ticket: l.body.ticket, code: '000000' } });
    assert.equal(bad.status, 401);
    // same code that enabled 2FA is already used for this step → replay refused
    const replay = await call('/api/v1/admin/auth/2fa', { method: 'POST', body: { ticket: l.body.ticket, code: authenticator.generate(s.body.secret) } });
    assert.equal(replay.status, 401);
    // turn it off for the rest of the tests (directly — waiting 30s for a fresh step is slow)
    await M.Admin.updateOne({ email: 'owner@test.in' }, { $set: { totpEnabled: false }, $unset: { totpSecretEnc: 1, totpLastStep: 1 } });
  });
});

describe('http hardening', () => {
  test('security headers', async () => {
    const r = await call('/health');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(r.headers.get('content-security-policy')?.includes("default-src 'none'"));
    assert.equal(r.headers.get('x-powered-by'), null);
  });

  test('CORS blocks unknown origins', async () => {
    const r = await call('/api/v1/public/catalog', { headers: { Origin: 'https://evil.example' } });
    assert.equal(r.status, 403);
  });

  test('oversized and malformed JSON are refused', async () => {
    const big = await pub('/enquiries', { method: 'POST', body: { name: 'x'.repeat(300_000) } });
    assert.equal(big.status, 413);
    const bad = await call('/api/v1/public/orders', { method: 'POST', raw: '{"name":', headers: { 'Content-Type': 'application/json' } });
    assert.equal(bad.status, 400);
  });

  test('prototype pollution keys are stripped', async () => {
    const r = await pub('/orders', { method: 'POST', raw: JSON.stringify({ ...checkout([{ id: 'tg-003', qty: 1 }]), __proto__: { admin: true }, constructor: { prototype: { polluted: true } } }), headers: { 'Content-Type': 'application/json' } });
    assert.ok([201, 409].includes(r.status));
    assert.equal({}.polluted, undefined);
    assert.equal({}.admin, undefined);
  });

  test('errors never leak stack traces', async () => {
    const r = await pub('/products/%00bad/reviews');
    assert.ok(r.status >= 400);
    assert.ok(!r.text.includes('node_modules'));
  });
});

describe('public store', () => {
  test('catalog hides cost price and inactive products', async () => {
    await M.Product.updateOne({ id: 'tg-005' }, { $set: { status: 'Draft' } });
    const r = await pub('/catalog');
    assert.equal(r.status, 200);
    assert.ok(r.body.products.length > 0);
    assert.ok(r.body.products.every((p) => p.cost === undefined && p.status === undefined));
    assert.ok(!r.body.products.some((p) => p.id === 'tg-005'));
    assert.equal(r.body.settings.notifications, undefined);
  });

  test('checkout ignores prices sent by the browser', async () => {
    const p = await M.Product.findOne({ id: 'tg-003' }).lean();
    const r = await pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-003', qty: 2, price: 1 }], { total: 1, subtotal: 1, discount: 99999 }) });
    assert.equal(r.status, 201);
    assert.equal(r.body.order.subtotal, p.price * 2);
    const o = await M.Order.findOne({ id: r.body.order.id }).lean();
    assert.equal(o.payStatus, 'Pending', 'online payment is never trusted as paid');
    assert.equal((await M.Product.findOne({ id: 'tg-003' }).lean()).stock, p.stock - 2, 'stock reserved');
  });

  test('bulk tiers are applied by the server', async () => {
    const p = await M.Product.findOne({ id: 'tg-004' }).lean();
    const r = await pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-004', qty: 100 }], { pay: 'net' }) });
    assert.equal(r.status, 201);
    assert.equal(r.body.order.items[0].price, Math.round(p.price * 0.85));
  });

  test('cannot buy draft products or invalid options', async () => {
    assert.equal((await pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-005', qty: 1 }]) })).status, 400);
    assert.equal((await pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-009', option: '99"', qty: 1 }]) })).status, 400);
  });

  test('cannot buy more than in stock; stock untouched on failure', async () => {
    await M.Product.updateOne({ id: 'tg-006' }, { $set: { stock: 3 } });
    const r = await pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-006', qty: 4 }]) });
    assert.equal(r.status, 409);
    assert.equal((await M.Product.findOne({ id: 'tg-006' }).lean()).stock, 3);
  });

  test('two buyers racing for the last units: only one wins', async () => {
    await M.Product.updateOne({ id: 'tg-007' }, { $set: { stock: 5 } });
    const rs = await Promise.all(Array.from({ length: 6 }, (_, i) => pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-007', qty: 5 }], { phone: `98765432${10 + i}` }) })));
    assert.equal(rs.filter((r) => r.status === 201).length, 1);
    assert.equal((await M.Product.findOne({ id: 'tg-007' }).lean()).stock, 0);
  });

  test('COD limit enforced', async () => {
    await M.Product.updateOne({ id: 'tg-008' }, { $set: { stock: 5000 } });
    const r = await pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-008', qty: 500 }], { pay: 'cod' }) });
    assert.equal(r.status, 400);
    assert.match(r.body.error.message, /Cash on delivery/);
  });

  test('coupons: validated server-side, limits respected atomically', async () => {
    await M.Coupon.create({ id: 'cp_t', code: 'ONCE10', type: 'percent', value: 10, limit: 1, used: 0, expires: new Date(Date.now() + 86400000), active: true });
    const ok = await pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-010', qty: 1 }], { coupon: 'ONCE10', phone: '9123456780' }) });
    assert.equal(ok.status, 201);
    assert.ok(ok.body.order.discount > 0);
    const used = await pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-010', qty: 1 }], { coupon: 'ONCE10', phone: '9123456781' }) });
    assert.equal(used.status, 400);
    const fake = await pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-010', qty: 1 }], { coupon: 'FREEMONEY' }) });
    assert.equal(fake.status, 400);
  });

  test('order tracking needs the matching phone', async () => {
    const o = await M.Order.findOne().lean();
    assert.equal((await pub('/orders/track', { method: 'POST', body: { id: o.id, phone: '9000000000' } })).status, 404);
    const r = await pub('/orders/track', { method: 'POST', body: { id: o.id, phone: o.phone } });
    assert.equal(r.status, 200);
    assert.equal(r.body.order.address, undefined, 'no address in tracking');
  });

  test('honeypot silently drops bots', async () => {
    const before = await M.Enquiry.countDocuments();
    const r = await pub('/enquiries', { method: 'POST', body: { name: 'Bot', phone: '9876500000', items: [{ id: 'tg-003', qty: 50 }], website: 'http://spam' } });
    assert.equal(r.status, 201);
    assert.equal(await M.Enquiry.countDocuments(), before);
  });

  test('public enquiry and review are stored for moderation', async () => {
    const e = await pub('/enquiries', { method: 'POST', body: { name: 'Ritu', company: 'Acme', phone: '9876500001', source: 'WhatsApp', items: [{ id: 'tg-003', qty: 200 }] } });
    assert.equal(e.status, 201);
    const rv = await pub('/reviews', { method: 'POST', body: { productId: 'tg-003', name: 'Amit', rating: 5, text: '<img src=x onerror=alert(1)> great wiper' } });
    assert.equal(rv.status, 201);
    const saved = await M.Review.findOne({ name: 'Amit' }).lean();
    assert.equal(saved.status, 'Pending', 'not public until approved');
    const pubList = await pub('/products/tg-003/reviews');
    assert.ok(!pubList.body.data.some((r) => r.name === 'Amit'));
  });
});

describe('admin operations', () => {
  test('bootstrap returns everything', async () => {
    const r = await admin('/bootstrap');
    assert.equal(r.status, 200);
    for (const k of ['products', 'orders', 'customers', 'enquiries', 'settings', 'storefront']) assert.ok(k in r.body, k);
  });

  test('product create validates input and rejects script URLs', async () => {
    const bad = await admin('/products', { method: 'POST', body: { code: 'TG-900', name: 'X', category: 'wipers', price: 100, images: ['javascript:alert(1)'] } });
    assert.equal(bad.status, 422);
    const ok = await admin('/products', { method: 'POST', body: { code: 'TG-900', name: 'New Wiper', category: 'wipers', price: 199, stock: 10, status: 'Active' } });
    assert.equal(ok.status, 201);
    const dup = await admin('/products', { method: 'POST', body: { code: 'TG-900', name: 'Again', category: 'wipers', price: 199 } });
    assert.equal(dup.status, 409);
  });

  test('stock can only go down to zero, every change is logged', async () => {
    const r = await admin('/products/tg-900/stock', { method: 'POST', body: { delta: -11, reason: 'Damaged' } });
    assert.equal(r.status, 400);
    const ok = await admin('/products/tg-900/stock', { method: 'POST', body: { delta: -4, reason: 'Damaged' } });
    assert.equal(ok.body.product.stock, 6);
    assert.ok(await M.InventoryLog.exists({ productId: 'tg-900', delta: -4 }));
  });

  test('order flow: no skipping steps, ship needs AWB, cancel restocks', async () => {
    const o = (await pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-900', qty: 2 }], { phone: '9988776655' }) })).body.order;
    assert.equal((await M.Product.findOne({ id: 'tg-900' }).lean()).stock, 4);
    assert.equal((await admin('/orders/status', { method: 'POST', body: { ids: [o.id], status: 'Delivered' } })).status, 400);
    assert.equal((await admin(`/orders/${o.id}/ship`, { method: 'POST', body: { courier: 'DTDC', awb: '' } })).status, 422);
    assert.equal((await admin('/orders/status', { method: 'POST', body: { ids: [o.id], status: 'Packed' } })).status, 200);
    const shipped = await admin(`/orders/${o.id}/ship`, { method: 'POST', body: { courier: 'DTDC', awb: 'D123456789' } });
    assert.equal(shipped.body.order.status, 'Shipped');
    const c = await admin('/orders/status', { method: 'POST', body: { ids: [o.id], status: 'Cancelled' } });
    assert.equal(c.status, 200);
    assert.equal((await M.Product.findOne({ id: 'tg-900' }).lean()).stock, 6, 'restocked');
    assert.equal((await admin('/orders/status', { method: 'POST', body: { ids: [o.id], status: 'Placed' } })).status, 400, 'cancelled is final');
  });

  test('refund cannot exceed the order total', async () => {
    const o = (await pub('/orders', { method: 'POST', body: checkout([{ id: 'tg-012', qty: 1 }], { phone: '9988776600' }) })).body.order;
    await admin(`/orders/${o.id}`, { method: 'PATCH', body: { payStatus: 'Paid' } });
    assert.equal((await admin(`/orders/${o.id}/refund`, { method: 'POST', body: { amount: o.total + 1 } })).status, 400);
    assert.equal((await admin(`/orders/${o.id}/refund`, { method: 'POST', body: { amount: o.total } })).status, 200);
  });

  test('settings: unknown / prototype sections refused, tiers validated', async () => {
    assert.equal((await admin('/settings/__proto__', { method: 'PUT', body: {} })).status, 404);
    assert.equal((await admin('/settings/constructor', { method: 'PUT', body: {} })).status, 404);
    assert.equal((await admin('/settings/tiers', { method: 'PUT', body: [{ min: 5, off: 10 }] })).status, 422);
    const ok = await admin('/settings/tiers', { method: 'PUT', body: [{ min: 1, off: 0 }, { min: 10, off: 7 }] });
    assert.equal(ok.status, 200);
  });

  test('uploads: real image accepted, disguised HTML rejected, served safely', async () => {
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');
    const fd = new FormData();
    fd.append('files', new Blob([png], { type: 'image/png' }), 'dot.png');
    const r = await fetch(base + '/api/v1/admin/media', { method: 'POST', headers: { Authorization: `Bearer ${token}`, Origin: ORIGIN }, body: fd });
    assert.equal(r.status, 201);
    const { files } = await r.json();
    const path = new URL(files[0].url).pathname;
    const img = await fetch(base + path);
    assert.equal(img.headers.get('content-type'), 'image/png');
    assert.equal(img.headers.get('x-content-type-options'), 'nosniff');

    const evil = new FormData();
    evil.append('files', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'x.png');
    const e = await fetch(base + '/api/v1/admin/media', { method: 'POST', headers: { Authorization: `Bearer ${token}`, Origin: ORIGIN }, body: evil });
    assert.equal(e.status, 400);

    const anon = await fetch(base + '/api/v1/admin/media', { method: 'POST', headers: { Origin: ORIGIN }, body: fd });
    assert.equal(anon.status, 401);
    assert.equal((await fetch(base + '/media/../../etc/passwd')).status, 404);
  });

  test('sign out everywhere kills the current token', async () => {
    assert.equal((await admin('/auth/logout-all', { method: 'POST' })).status, 200);
    assert.equal((await admin('/auth/me')).status, 401);
  });
});
