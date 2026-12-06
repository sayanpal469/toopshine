/**
 * Razorpay flow against a fake Razorpay API (no real keys or money needed).
 *   TEST_MONGODB_URI=mongodb://127.0.0.1:27017/teamgenix_test npm test
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, beforeEach, describe, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/teamgenix_test';
process.env.JWT_ADMIN_SECRET = crypto.randomBytes(48).toString('base64url');
process.env.DATA_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
process.env.RAZORPAY_KEY_ID = 'rzp_test_FakeKey123';
process.env.RAZORPAY_KEY_SECRET = 'fake_key_secret_for_tests';
process.env.RAZORPAY_WEBHOOK_SECRET = 'fake_webhook_secret';
process.env.LOG_LEVEL = 'silent';
if (!/test/i.test(process.env.MONGODB_URI)) throw new Error('TEST_MONGODB_URI must contain "test"');

/* ---------- fake Razorpay ---------- */
const fake = { orders: new Map(), payments: new Map(), refunds: [], down: false };
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (!u.startsWith('https://api.razorpay.com/')) return realFetch(url, init);
  if (fake.down) throw new TypeError('fetch failed');
  const auth = Buffer.from(String(init.headers?.Authorization ?? '').replace('Basic ', ''), 'base64').toString();
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  if (auth !== `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`) return json(401, { error: { code: 'BAD_REQUEST_ERROR', description: 'auth' } });
  const path = u.slice('https://api.razorpay.com/v1'.length);
  const body = init.body ? JSON.parse(init.body) : {};
  let m;
  if (path === '/orders' && init.method === 'POST') {
    const o = { id: 'order_' + crypto.randomBytes(7).toString('hex'), amount: body.amount, currency: body.currency, receipt: body.receipt, status: 'created' };
    fake.orders.set(o.id, o);
    return json(200, o);
  }
  if ((m = path.match(/^\/orders\/([^/]+)\/payments$/))) return json(200, { items: [...fake.payments.values()].filter((p) => p.order_id === decodeURIComponent(m[1])) });
  if ((m = path.match(/^\/payments\/([^/]+)\/capture$/))) {
    const p = fake.payments.get(decodeURIComponent(m[1]));
    p.status = 'captured';
    return json(200, p);
  }
  if ((m = path.match(/^\/payments\/([^/]+)\/refund$/))) {
    const r = { id: 'rfnd_' + crypto.randomBytes(6).toString('hex'), payment_id: decodeURIComponent(m[1]), amount: body.amount, status: 'processed' };
    fake.refunds.push(r);
    return json(200, r);
  }
  if ((m = path.match(/^\/payments\/([^/]+)$/))) {
    const p = fake.payments.get(decodeURIComponent(m[1]));
    return p ? json(200, p) : json(400, { error: { description: 'not found' } });
  }
  return json(404, { error: { description: 'unknown' } });
};
/** Simulate the customer paying in the popup. */
function pay(rzpOrderId, { amount, status = 'captured', method = 'upi' } = {}) {
  const o = fake.orders.get(rzpOrderId);
  const p = { id: 'pay_' + crypto.randomBytes(7).toString('hex'), order_id: rzpOrderId, amount: amount ?? o.amount, currency: 'INR', status, method, created_at: Math.floor(Date.now() / 1000) };
  fake.payments.set(p.id, p);
  const signature = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${rzpOrderId}|${p.id}`).digest('hex');
  return { razorpay_order_id: rzpOrderId, razorpay_payment_id: p.id, razorpay_signature: signature, payment: p };
}

const { default: bcrypt } = await import('bcryptjs');
const { default: mongoose } = await import('mongoose');
const { createApp } = await import('../src/app.js');
const { connectDB } = await import('../src/config/db.js');
const M = await import('../src/models/index.js');
const { seedProducts, CATEGORIES } = await import('../src/seed/catalog.js');
const { DEFAULT_SETTINGS, clearSettingsCache } = await import('../src/services/settings.js');
const { expireUnpaidOrders } = await import('../src/services/razorpay.js');

let server, base, token;
const ORIGIN = 'http://localhost:5173';
async function call(path, { method = 'GET', body, auth, raw, headers = {} } = {}) {
  const h = { Origin: ORIGIN, ...headers };
  if (body !== undefined || raw) h['Content-Type'] = 'application/json';
  if (auth) h.Authorization = `Bearer ${auth}`;
  const res = await realFetch(base + path, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const pub = (p, o) => call('/api/v1/public' + p, o);
const admin = (p, o = {}) => call('/api/v1/admin' + p, { ...o, auth: token });
let phoneN = 9700000000;
const checkout = (extra = {}) => ({ name: 'Pay Tester', phone: String(phoneN++), address: { line: '1 Test Rd', pin: '700001', city: 'Kolkata', state: 'West Bengal' }, pay: 'upi', items: [{ id: 'tg-003', qty: 2 }], ...extra });
const stock = async (id = 'tg-003') => (await M.Product.findOne({ id }).lean()).stock;
const webhook = (event, secret = process.env.RAZORPAY_WEBHOOK_SECRET) => {
  const raw = JSON.stringify(event);
  return call('/api/v1/webhooks/razorpay', { method: 'POST', raw, headers: { 'X-Razorpay-Signature': crypto.createHmac('sha256', secret).update(raw).digest('hex') } });
};

before(async () => {
  await connectDB();
  await mongoose.connection.db.dropDatabase();
  await M.Admin.create({ email: 'owner@test.in', name: 'Owner', passwordHash: await bcrypt.hash('Correct horse 42', 4) });
  await M.Product.insertMany(seedProducts().slice(0, 12).map((p) => ({ ...p, stock: 500 })));
  await M.Category.insertMany(CATEGORIES);
  await M.Setting.create({ key: 'settings', value: DEFAULT_SETTINGS });
  clearSettingsCache();
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  token = (await call('/api/v1/admin/auth/login', { method: 'POST', body: { email: 'owner@test.in', password: 'Correct horse 42' } })).body.token;
});
beforeEach(() => (fake.down = false));
after(async () => {
  server?.close();
  await mongoose.connection.db?.dropDatabase();
  await mongoose.disconnect();
});

describe('checkout → Razorpay', () => {
  test('online checkout opens a Razorpay order for exactly the server total; secret never sent', async () => {
    const r = await pub('/orders', { method: 'POST', body: checkout() });
    assert.equal(r.status, 201);
    assert.equal(r.body.razorpay.amount, r.body.order.total * 100);
    assert.equal(r.body.razorpay.keyId, 'rzp_test_FakeKey123');
    assert.ok(!JSON.stringify(r.body).includes('fake_key_secret'));
    assert.equal(fake.orders.get(r.body.razorpay.orderId).receipt, r.body.order.id);
    assert.equal(r.body.order.payStatus, 'Pending');
  });

  test('COD skips the gateway', async () => {
    const r = await pub('/orders', { method: 'POST', body: checkout({ pay: 'cod' }) });
    assert.equal(r.status, 201);
    assert.equal(r.body.razorpay, null);
  });

  test('gateway down → order undone, stock released', async () => {
    const before = await stock();
    fake.down = true;
    const r = await pub('/orders', { method: 'POST', body: checkout() });
    assert.equal(r.status, 503);
    assert.equal(await stock(), before);
  });

  test('forged signature is refused, order stays unpaid', async () => {
    const c = checkout();
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: c })).body;
    const p = pay(razorpay.orderId);
    const r = await pub('/payments/razorpay/verify', { method: 'POST', body: { orderId: order.id, phone: c.phone, ...p, razorpay_signature: 'a'.repeat(64), payment: undefined } });
    assert.equal(r.status, 400);
    assert.equal((await M.Order.findOne({ id: order.id }).lean()).payStatus, 'Pending');
  });

  test('a real payment for another (cheaper) order cannot pay this one', async () => {
    const cheap = checkout({ items: [{ id: 'tg-001', qty: 1 }] });
    const a = (await pub('/orders', { method: 'POST', body: cheap })).body;
    const bc = checkout({ items: [{ id: 'tg-002', qty: 20 }] });
    const b = (await pub('/orders', { method: 'POST', body: bc })).body;
    const p = pay(a.razorpay.orderId); // validly signed — but for order A
    const r = await pub('/payments/razorpay/verify', { method: 'POST', body: { orderId: b.order.id, phone: bc.phone, razorpay_order_id: p.razorpay_order_id, razorpay_payment_id: p.razorpay_payment_id, razorpay_signature: p.razorpay_signature } });
    assert.equal(r.status, 400);
    assert.equal((await M.Order.findOne({ id: b.order.id }).lean()).payStatus, 'Pending');
  });

  test('underpaid payment is not accepted', async () => {
    const c = checkout();
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: c })).body;
    const p = pay(razorpay.orderId, { amount: 100 });
    const r = await pub('/payments/razorpay/verify', { method: 'POST', body: { orderId: order.id, phone: c.phone, razorpay_order_id: p.razorpay_order_id, razorpay_payment_id: p.razorpay_payment_id, razorpay_signature: p.razorpay_signature } });
    assert.equal(r.status, 400);
    assert.equal((await M.Order.findOne({ id: order.id }).lean()).payStatus, 'Pending');
  });

  test('wrong phone cannot verify someone else’s order', async () => {
    const c = checkout();
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: c })).body;
    const p = pay(razorpay.orderId);
    const r = await pub('/payments/razorpay/verify', { method: 'POST', body: { orderId: order.id, phone: '9000000001', razorpay_order_id: p.razorpay_order_id, razorpay_payment_id: p.razorpay_payment_id, razorpay_signature: p.razorpay_signature } });
    assert.equal(r.status, 400);
  });

  test('genuine payment → Paid; verifying twice is harmless', async () => {
    const c = checkout();
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: c })).body;
    const p = pay(razorpay.orderId, { status: 'authorized' }); // server must capture it
    const body = { orderId: order.id, phone: c.phone, razorpay_order_id: p.razorpay_order_id, razorpay_payment_id: p.razorpay_payment_id, razorpay_signature: p.razorpay_signature };
    const r = await pub('/payments/razorpay/verify', { method: 'POST', body });
    assert.equal(r.status, 200);
    assert.equal(r.body.order.payStatus, 'Paid');
    assert.equal(fake.payments.get(p.razorpay_payment_id).status, 'captured');
    assert.equal((await pub('/payments/razorpay/verify', { method: 'POST', body })).status, 200);
    const saved = await M.Order.findOne({ id: order.id }).lean();
    assert.equal(saved.payment.rzpPaymentId, p.razorpay_payment_id);
    assert.equal(saved.timeline.filter((t) => t.status === 'Payment').length, 1, 'recorded once');
  });

  test('retry keeps the original deadline', async () => {
    const c = checkout();
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: c })).body;
    const r = await pub('/payments/razorpay/retry', { method: 'POST', body: { orderId: order.id, phone: c.phone } });
    assert.equal(r.status, 200);
    assert.notEqual(r.body.razorpay.orderId, razorpay.orderId);
    assert.equal(new Date(r.body.razorpay.expiresAt).getTime(), new Date(razorpay.expiresAt).getTime());
  });
});

describe('webhooks', () => {
  test('unsigned / wrongly signed webhooks are rejected', async () => {
    assert.equal((await call('/api/v1/webhooks/razorpay', { method: 'POST', raw: '{"event":"payment.captured"}' })).status, 400);
    assert.equal((await webhook({ id: 'evt_x', event: 'payment.captured' }, 'attacker-secret')).status, 400);
  });

  test('payment.captured marks the order paid (customer closed the browser); replays ignored', async () => {
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: checkout() })).body;
    const p = pay(razorpay.orderId);
    const ev = { id: 'evt_' + crypto.randomBytes(5).toString('hex'), event: 'payment.captured', payload: { payment: { entity: p.payment } } };
    assert.equal((await webhook(ev)).status, 200);
    assert.equal((await M.Order.findOne({ id: order.id }).lean()).payStatus, 'Paid');
    assert.equal((await webhook(ev)).status, 200);
    assert.equal(await M.PaymentEvent.countDocuments({ _id: `payment.captured:${ev.id}` }), 1);
  });

  test('a forged webhook claiming a payment that Razorpay never saw does nothing', async () => {
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: checkout() })).body;
    // attacker knows the webhook format but not the secret
    const r = await webhook({ id: 'evt_forged', event: 'payment.captured', payload: { payment: { entity: { id: 'pay_doesnotexist', order_id: razorpay.orderId } } } }, 'guess');
    assert.equal(r.status, 400);
    assert.equal((await M.Order.findOne({ id: order.id }).lean()).payStatus, 'Pending');
  });
});

describe('expiry & refunds', () => {
  test('unpaid orders expire and release stock', async () => {
    const before = await stock();
    const { order } = (await pub('/orders', { method: 'POST', body: checkout() })).body;
    assert.equal(await stock(), before - 2);
    await M.Order.updateOne({ id: order.id }, { $set: { 'payment.expiresAt': new Date(Date.now() - 1000) } });
    await expireUnpaidOrders();
    const o = await M.Order.findOne({ id: order.id }).lean();
    assert.equal(o.status, 'Cancelled');
    assert.equal(o.payStatus, 'Failed');
    assert.equal(await stock(), before);
  });

  test('sweeper catches a payment whose webhook was missed', async () => {
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: checkout() })).body;
    pay(razorpay.orderId);
    await M.Order.updateOne({ id: order.id }, { $set: { 'payment.expiresAt': new Date(Date.now() - 1000) } });
    await expireUnpaidOrders();
    assert.equal((await M.Order.findOne({ id: order.id }).lean()).payStatus, 'Paid');
  });

  test('money arriving after expiry is refunded automatically, exactly once', async () => {
    const c = checkout();
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: c })).body;
    await M.Order.updateOne({ id: order.id }, { $set: { 'payment.expiresAt': new Date(Date.now() - 1000) } });
    await expireUnpaidOrders(); // no payment yet → cancelled
    const p = pay(razorpay.orderId);
    const n = fake.refunds.length;
    const body = { orderId: order.id, phone: c.phone, razorpay_order_id: p.razorpay_order_id, razorpay_payment_id: p.razorpay_payment_id, razorpay_signature: p.razorpay_signature };
    const [a, b] = await Promise.all([pub('/payments/razorpay/verify', { method: 'POST', body }), webhook({ id: 'evt_late', event: 'payment.captured', payload: { payment: { entity: p.payment } } })]);
    assert.ok([400].includes(a.status) && b.status === 200);
    assert.equal(fake.refunds.length - n, 1, 'one refund only');
    assert.equal((await M.Order.findOne({ id: order.id }).lean()).payStatus, 'Refunded');
  });

  test('admin cancel of a paid order refunds through Razorpay and restocks', async () => {
    const c = checkout();
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: c })).body;
    const p = pay(razorpay.orderId);
    await pub('/payments/razorpay/verify', { method: 'POST', body: { orderId: order.id, phone: c.phone, razorpay_order_id: p.razorpay_order_id, razorpay_payment_id: p.razorpay_payment_id, razorpay_signature: p.razorpay_signature } });
    const n = fake.refunds.length;
    const r = await admin('/orders/status', { method: 'POST', body: { ids: [order.id], status: 'Cancelled' } });
    assert.equal(r.status, 200);
    assert.equal(fake.refunds.length - n, 1);
    assert.equal(fake.refunds.at(-1).amount, order.total * 100);
    assert.equal(r.body.data[0].payStatus, 'Refunded');
  });

  test('partial refunds go through Razorpay and cannot exceed what was paid', async () => {
    const c = checkout();
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: c })).body;
    const p = pay(razorpay.orderId);
    await pub('/payments/razorpay/verify', { method: 'POST', body: { orderId: order.id, phone: c.phone, razorpay_order_id: p.razorpay_order_id, razorpay_payment_id: p.razorpay_payment_id, razorpay_signature: p.razorpay_signature } });
    assert.equal((await admin(`/orders/${order.id}/refund`, { method: 'POST', body: { amount: 100 } })).status, 200);
    assert.equal(fake.refunds.at(-1).amount, 10000);
    assert.equal((await admin(`/orders/${order.id}/refund`, { method: 'POST', body: { amount: order.total } })).status, 400);
    assert.equal((await admin(`/orders/${order.id}/refund`, { method: 'POST', body: { amount: order.total - 100 } })).status, 200);
  });

  test('if Razorpay refuses the refund, the order is not marked refunded', async () => {
    const c = checkout();
    const { order, razorpay } = (await pub('/orders', { method: 'POST', body: c })).body;
    const p = pay(razorpay.orderId);
    await pub('/payments/razorpay/verify', { method: 'POST', body: { orderId: order.id, phone: c.phone, razorpay_order_id: p.razorpay_order_id, razorpay_payment_id: p.razorpay_payment_id, razorpay_signature: p.razorpay_signature } });
    fake.down = true;
    const r = await admin('/orders/status', { method: 'POST', body: { ids: [order.id], status: 'Cancelled' } });
    assert.equal(r.status, 503);
    const o = await M.Order.findOne({ id: order.id }).lean();
    assert.equal(o.payStatus, 'Paid');
    assert.equal(o.status, 'Placed');
  });

  test('admin cannot mark a Razorpay order paid without a real payment', async () => {
    const { order } = (await pub('/orders', { method: 'POST', body: checkout() })).body;
    const r = await admin(`/orders/${order.id}`, { method: 'PATCH', body: { payStatus: 'Paid' } });
    assert.equal(r.status, 400);
    assert.equal((await M.Order.findOne({ id: order.id }).lean()).payStatus, 'Pending');
  });
});
