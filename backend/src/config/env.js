import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

// backend/.env, wherever the process was started from (the host may start it from the repo root)
dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env'), quiet: true });

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');
const csv = z
  .string()
  .optional()
  .transform((v) => (v ? v.split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean) : []));

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    /** a port number, or a pipe/socket path (some hosts, e.g. LiteSpeed/Passenger, pass one) */
    PORT: z
      .string()
      .trim()
      .default('5000')
      .transform((v) => (/^\d+$/.test(v) ? Number(v) : v)),
    API_PUBLIC_URL: z.string().url().default('http://localhost:5000'),
    CLIENT_URL: z.string().url().default('http://localhost:5173'),
    ADMIN_URL: z.string().url().default('http://localhost:5174'),
    CORS_EXTRA_ORIGINS: csv,

    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),

    JWT_ADMIN_SECRET: z.string().min(32, 'JWT_ADMIN_SECRET must be at least 32 characters'),
    JWT_ADMIN_TTL: z.string().default('8h'),
    /** 64 hex chars (32 bytes) — encrypts TOTP secrets at rest */
    DATA_ENCRYPTION_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/, 'DATA_ENCRYPTION_KEY must be 64 hex characters (openssl rand -hex 32)'),

    LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(3).max(20).default(5),
    LOGIN_LOCK_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),

    MAX_IMAGE_MB: z.coerce.number().positive().max(10).default(3),

    SEED_ADMIN_EMAIL: z.string().email().default('admin@teamgenix.in'),
    SEED_ADMIN_PASSWORD: z.string().optional().default(''),
    SEED_ADMIN_NAME: z.string().default('Admin'),

    /* Razorpay — leave empty to take online orders as "Pending" (staff mark them paid) */
    RAZORPAY_KEY_ID: z.string().trim().regex(/^(rzp_(test|live)_[A-Za-z0-9]+)?$/, 'RAZORPAY_KEY_ID looks wrong (rzp_test_… or rzp_live_…)').default(''),
    RAZORPAY_KEY_SECRET: z.string().trim().default(''),
    RAZORPAY_WEBHOOK_SECRET: z.string().trim().default(''),
    /** unpaid online orders are cancelled (stock returned) after this many minutes */
    PAYMENT_TIMEOUT_MINUTES: z.coerce.number().int().min(10).max(1440).default(30),

    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    TRUST_PROXY: bool.optional(),
  })
  .superRefine((e, ctx) => {
    if (e.NODE_ENV === 'production' && !e.API_PUBLIC_URL.startsWith('https://'))
      ctx.addIssue({ code: 'custom', path: ['API_PUBLIC_URL'], message: 'must be https in production' });
    if (e.NODE_ENV === 'production' && /change-me|example|secret/i.test(e.JWT_ADMIN_SECRET))
      ctx.addIssue({ code: 'custom', path: ['JWT_ADMIN_SECRET'], message: 'looks like a placeholder — generate a random secret' });
    if (!!e.RAZORPAY_KEY_ID !== !!e.RAZORPAY_KEY_SECRET)
      ctx.addIssue({ code: 'custom', path: ['RAZORPAY_KEY_SECRET'], message: 'set both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (or neither)' });
    if (e.RAZORPAY_KEY_ID && !e.RAZORPAY_WEBHOOK_SECRET)
      ctx.addIssue({ code: 'custom', path: ['RAZORPAY_WEBHOOK_SECRET'], message: 'set RAZORPAY_WEBHOOK_SECRET (Razorpay Dashboard → Webhooks) so payments are confirmed even if the customer closes the browser' });
    if (e.NODE_ENV === 'production' && e.RAZORPAY_KEY_ID.startsWith('rzp_test_'))
      ctx.addIssue({ code: 'custom', path: ['RAZORPAY_KEY_ID'], message: 'test keys are not allowed in production' });
  });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const lines = parsed.error.issues.map((issue) => `  • ${issue.path.join('.') || 'env'}: ${issue.message}`);
  // thrown (not process.exit) so the root server.js entry can still answer with a 503 page and log why
  const err = new Error(`Invalid environment configuration:\n${lines.join('\n')}\nSet these in .env (local) or the host's environment variables.`);
  err.code = 'INVALID_ENV';
  throw err;
}

const e = parsed.data;

/** "https://site.in" → also allow "https://www.site.in" (and the reverse). */
const withWww = (u) => {
  const url = u.replace(/\/+$/, '');
  const m = url.match(/^(https?:\/\/)(www\.)?([^/:]+)(:\d+)?$/i);
  if (!m || !m[3].includes('.') || /^[\d.]+$/.test(m[3])) return [url];
  return [url, `${m[1]}${m[2] ? '' : 'www.'}${m[3]}${m[4] ?? ''}`];
};

export const env = {
  ...e,
  isProd: e.NODE_ENV === 'production',
  isTest: e.NODE_ENV === 'test',
  trustProxy: e.TRUST_PROXY ?? e.NODE_ENV === 'production',
  razorpay: e.RAZORPAY_KEY_ID ? { keyId: e.RAZORPAY_KEY_ID, mode: e.RAZORPAY_KEY_ID.startsWith('rzp_live_') ? 'Live' : 'Test' } : null,
  // API_PUBLIC_URL too: when store + admin are served by this server, browsers send it as Origin on POSTs
  corsOrigins: [...new Set([...withWww(e.CLIENT_URL), ...withWww(e.ADMIN_URL), ...withWww(e.API_PUBLIC_URL), ...e.CORS_EXTRA_ORIGINS])],
};
