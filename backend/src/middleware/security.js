import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** Strip "$op" and "a.b" keys (NoSQL operator injection) and prototype-pollution keys from any object. */
export function clean(value, depth = 0) {
  if (depth > 20 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));
  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.') || BAD_KEYS.has(key)) delete value[key];
    else value[key] = clean(value[key], depth + 1);
  }
  return value;
}

export function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === 'object') clean(req.body);
  if (req.params && typeof req.params === 'object') clean(req.params);
  next();
}

const handler = (_req, res) => res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a little and try again.' } });
const base = { standardHeaders: 'draft-8', legacyHeaders: false, handler };
const skip = () => process.env.NODE_ENV === 'test' && process.env.RATE_LIMITS !== 'on';

/** Whole API: generous, stops scripted floods. */
export const apiLimiter = rateLimit({ ...base, windowMs: 60_000, limit: 300, skip });

/** Admin sign-in: per IP + email so one attacker can't lock out the admin from everywhere. */
export const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60_000,
  limit: 10,
  skip,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.email ?? '').toLowerCase().slice(0, 100)}`,
});
export const twoFactorLimiter = rateLimit({ ...base, windowMs: 15 * 60_000, limit: 10, skip });

/** Public write endpoints (checkout, enquiries, reviews). */
export const orderLimiter = rateLimit({ ...base, windowMs: 60 * 60_000, limit: 20, skip });
export const formLimiter = rateLimit({ ...base, windowMs: 60 * 60_000, limit: 10, skip });
export const lookupLimiter = rateLimit({ ...base, windowMs: 15 * 60_000, limit: 30, skip });

/** Honeypot: bots fill every field. A real form leaves `website` empty. */
export function honeypot(req, res, next) {
  if (req.body?.website) return res.status(201).json({ ok: true }); // pretend success, store nothing
  next();
}
