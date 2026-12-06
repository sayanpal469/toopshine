/**
 * Razorpay (Standard Checkout) — server side.
 *
 *   1. checkout  → createGatewayOrder(): Razorpay order for the exact server-computed total
 *   2. browser   → Razorpay popup → { razorpay_payment_id, razorpay_order_id, razorpay_signature }
 *   3. /verify   → HMAC signature check + fetch the payment from Razorpay + amount/currency/order match
 *   4. webhook   → same confirmation path, signed with the webhook secret (covers closed browsers)
 *   5. sweeper   → unpaid orders expire, stock goes back; late payments on expired orders are refunded
 *
 * The browser is never trusted: an order becomes Paid only after Razorpay itself says the
 * payment for *this* order and *this* amount is captured.
 */
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { Order, PaymentEvent } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { safeEqual } from '../utils/helpers.js';
import { logger } from '../utils/logger.js';
import { logActivity } from './audit.js';
import { restock } from './orders.js';

const API = 'https://api.razorpay.com/v1';
export const ONLINE = new Set(['upi', 'card', 'net']);
export const gatewayEnabled = () => !!env.razorpay;
const paise = (rupees) => Math.round(rupees * 100);

/** Low-level call. Errors are logged in detail but surfaced to users generically. */
async function rzp(path, { method = 'GET', body } = {}) {
  if (!gatewayEnabled()) throw ApiError.unavailable('Online payments are not set up');
  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15_000);
  let res;
  try {
    res = await fetch(API + path, { method, headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal });
  } catch (err) {
    logger.error({ err: err.message, path }, 'Razorpay unreachable');
    throw ApiError.unavailable('Payment service is not responding. Please try again in a minute.', { code: 'GATEWAY_DOWN' });
  } finally {
    clearTimeout(t);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    logger.error({ status: res.status, path, error: data?.error }, 'Razorpay API error');
    throw new ApiError(502, 'The payment service refused the request. Please try again.', { code: 'GATEWAY_ERROR' });
  }
  return data;
}

/** Create (or re-create for a retry) the Razorpay order for one of our orders. */
export async function createGatewayOrder(order) {
  const r = await rzp('/orders', {
    method: 'POST',
    body: { amount: paise(order.total), currency: 'INR', receipt: order.id, notes: { orderId: order.id } },
  });
  if (r.amount !== paise(order.total) || r.currency !== 'INR') throw new ApiError(502, 'Payment amount mismatch', { code: 'GATEWAY_ERROR' });
  order.payment = {
    ...(order.payment?.toObject?.() ?? order.payment ?? {}),
    provider: 'razorpay',
    rzpOrderId: r.id,
    attempts: (order.payment?.attempts ?? 0) + 1,
    expiresAt: new Date(Date.now() + env.PAYMENT_TIMEOUT_MINUTES * 60_000),
  };
  await order.save();
  return checkoutOptions(order);
}

/** What the browser needs to open the Razorpay popup — the key id is public, the secret never leaves the server. */
export function checkoutOptions(order) {
  return {
    keyId: env.RAZORPAY_KEY_ID,
    orderId: order.payment.rzpOrderId,
    amount: paise(order.total),
    currency: 'INR',
    name: 'Toopshine',
    description: `Order ${order.id}`,
    prefill: { name: order.name, email: order.email || undefined, contact: `+91${order.phone}` },
    method: order.pay, // preselect UPI / card / netbanking
    expiresAt: order.payment.expiresAt,
  };
}

/** Checkout callback signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
export function validCheckoutSignature(rzpOrderId, rzpPaymentId, signature) {
  const expected = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${rzpOrderId}|${rzpPaymentId}`).digest('hex');
  return safeEqual(expected, String(signature ?? ''));
}

/** Webhook signature over the exact raw body bytes. */
export function validWebhookSignature(rawBody, signature) {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !Buffer.isBuffer(rawBody)) return false;
  const expected = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest('hex');
  return safeEqual(expected, String(signature ?? ''));
}

/**
 * Ask Razorpay about a payment and settle our order. Idempotent: safe to call from the
 * browser callback, the webhook and the sweeper — whichever comes first wins.
 */
export async function settlePayment(rzpPaymentId, { source }) {
  let p = await rzp(`/payments/${encodeURIComponent(rzpPaymentId)}`);
  const order = await Order.findOne({ 'payment.rzpOrderId': p.order_id });
  if (!order) {
    logger.warn({ payment: p.id, rzpOrder: p.order_id }, 'payment for unknown order');
    return { ok: false, reason: 'UNKNOWN_ORDER' };
  }
  if (order.payStatus === 'Paid' && order.payment.rzpPaymentId === p.id) return { ok: true, order };

  if (p.amount !== paise(order.total) || p.currency !== 'INR') {
    logger.error({ order: order.id, expected: paise(order.total), got: p.amount }, 'payment amount mismatch');
    await logActivity({}, 'order', `⚠ Payment ${p.id} amount does not match order ${order.id} — check Razorpay`);
    return { ok: false, reason: 'AMOUNT_MISMATCH', order };
  }

  // auto-capture is off on some accounts: capture authorised payments ourselves
  if (p.status === 'authorized') p = await rzp(`/payments/${encodeURIComponent(p.id)}/capture`, { method: 'POST', body: { amount: p.amount, currency: 'INR' } });
  if (p.status !== 'captured') {
    if (p.status === 'failed') await Order.updateOne({ _id: order._id, payStatus: 'Pending' }, { $set: { 'payment.lastError': String(p.error_description ?? 'Payment failed').slice(0, 200) } });
    return { ok: false, reason: p.status === 'failed' ? 'FAILED' : 'NOT_CAPTURED', order };
  }

  // atomic: only a Pending, still-open order becomes Paid
  const paid = await Order.findOneAndUpdate(
    { _id: order._id, payStatus: 'Pending', status: { $nin: ['Cancelled', 'Returned'] } },
    {
      $set: { payStatus: 'Paid', 'payment.rzpPaymentId': p.id, 'payment.method': p.method ?? '', 'payment.paidAt': new Date(p.created_at * 1000 || Date.now()), 'payment.lastError': '' },
      $push: { timeline: { status: 'Payment', at: new Date(), note: `Paid online · ${p.method ?? 'Razorpay'} · ${p.id}` } },
    },
    { new: true },
  );
  if (paid) {
    await logActivity({}, 'order', `Payment received for ${paid.id} (${p.method}, via ${source})`);
    return { ok: true, order: paid };
  }

  // The order was cancelled/expired before the money arrived → give it back.
  // Claim the order atomically first so a webhook and a browser callback can't both refund.
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, status: 'Cancelled', payStatus: { $ne: 'Refunded' } },
    { $set: { payStatus: 'Refunded', refund: p.amount / 100, 'payment.rzpPaymentId': p.id } },
    { new: true },
  );
  if (claimed) {
    try {
      const rf = await rzp(`/payments/${encodeURIComponent(p.id)}/refund`, { method: 'POST', body: { amount: p.amount, notes: { reason: 'Order expired before payment', orderId: claimed.id } } });
      claimed.refunds.push({ id: rf.id, amount: p.amount / 100, status: rf.status, by: 'System' });
      claimed.timeline.push({ status: 'Refund', at: new Date(), note: `Late payment ${p.id} auto-refunded (order had expired)` });
      await claimed.save();
      await logActivity({}, 'order', `Late payment on expired ${claimed.id} refunded automatically`);
    } catch (err) {
      // release the claim so the next webhook retry / sweeper run tries again
      await Order.updateOne({ _id: claimed._id }, { $set: { payStatus: 'Failed', refund: 0, 'payment.lastError': 'Auto-refund of late payment failed — refund manually in Razorpay' } });
      await logActivity({}, 'order', `⚠ Late payment ${p.id} on ${claimed.id} could not be refunded automatically`);
      throw err;
    }
  }
  return { ok: false, reason: 'ORDER_CLOSED', order: await Order.findById(order._id) };
}

/** Admin "check payment": look the order up in Razorpay and settle it if a payment was captured. */
export async function syncOrderPayment(order) {
  if (!order.payment?.rzpOrderId) return { ok: false, reason: 'NO_GATEWAY_ORDER' };
  const { items = [] } = await rzp(`/orders/${encodeURIComponent(order.payment.rzpOrderId)}/payments`);
  const done = items.find((p) => p.status === 'captured' || p.status === 'authorized');
  if (!done) return { ok: false, reason: 'NOT_PAID' };
  return settlePayment(done.id, { source: 'admin check' });
}

/** Refund through Razorpay (full or partial). Throws if Razorpay refuses — the caller must not mark it refunded. */
export async function refundPayment(order, amount, by) {
  if (order.payment?.provider !== 'razorpay' || !order.payment.rzpPaymentId) return null; // manual / offline payment
  const rf = await rzp(`/payments/${encodeURIComponent(order.payment.rzpPaymentId)}/refund`, { method: 'POST', body: { amount: paise(amount), notes: { orderId: order.id, by } } });
  order.refunds.push({ id: rf.id, amount, status: rf.status, by });
  return rf;
}

/** Webhook body → settle. Returns quickly; every event id is processed once. */
export async function handleWebhook(event) {
  const id = event?.id ?? event?.payload?.payment?.entity?.id;
  if (!id) return;
  try {
    await PaymentEvent.create({ _id: `${event.event}:${id}`, event: event.event });
  } catch (e) {
    if (e?.code === 11000) return; // already processed (Razorpay retries)
    throw e;
  }
  const payment = event.payload?.payment?.entity;
  try {
    if (['payment.captured', 'payment.authorized', 'order.paid'].includes(event.event) && payment?.id) await settlePayment(payment.id, { source: 'webhook' });
    else if (event.event === 'payment.failed' && payment?.order_id)
      await Order.updateOne({ 'payment.rzpOrderId': payment.order_id, payStatus: 'Pending' }, { $set: { 'payment.lastError': String(payment.error_description ?? 'Payment failed').slice(0, 200) } });
  } catch (e) {
    // forget the event so Razorpay's retry gets processed
    await PaymentEvent.deleteOne({ _id: `${event.event}:${id}` });
    throw e;
  }
}

/**
 * Unpaid online orders past their deadline: re-check Razorpay (in case a webhook was missed),
 * otherwise cancel and return the stock.
 */
export async function expireUnpaidOrders() {
  const due = await Order.find({ payStatus: 'Pending', status: 'Placed', 'payment.provider': 'razorpay', 'payment.expiresAt': { $lt: new Date() } }).limit(50);
  for (const o of due) {
    try {
      if (gatewayEnabled() && o.payment.rzpOrderId) {
        const { items = [] } = await rzp(`/orders/${encodeURIComponent(o.payment.rzpOrderId)}/payments`);
        const done = items.find((p) => p.status === 'captured' || p.status === 'authorized');
        if (done) {
          await settlePayment(done.id, { source: 'sweeper' });
          continue;
        }
      }
      const fresh = await Order.findOne({ _id: o._id, payStatus: 'Pending', status: 'Placed' });
      if (!fresh) continue;
      fresh.status = 'Cancelled';
      fresh.payStatus = 'Failed';
      fresh.timeline.push({ status: 'Cancelled', at: new Date(), note: `Payment not completed within ${env.PAYMENT_TIMEOUT_MINUTES} minutes` });
      await restock(fresh, 'Payment not completed', 'System');
      await fresh.save();
      await logActivity({}, 'order', `${fresh.id} cancelled — payment not completed`);
    } catch (err) {
      logger.warn({ err: err.message, order: o.id }, 'expire check failed; will retry');
    }
  }
}

let timer;
export function startPaymentSweeper() {
  if (timer || env.isTest) return;
  timer = setInterval(() => expireUnpaidOrders().catch((err) => logger.error({ err }, 'payment sweeper')), 5 * 60_000);
  timer.unref();
}
export const stopPaymentSweeper = () => clearInterval(timer);
