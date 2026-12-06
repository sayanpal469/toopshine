import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { requireAdmin } from '../../middleware/auth.js';
import { loginLimiter, twoFactorLimiter } from '../../middleware/security.js';
import { validate, zEmail } from '../../middleware/validate.js';
import { Admin } from '../../models/index.js';
import { logActivity } from '../../services/audit.js';
import { signAdmin, signTicket, verifyTicket } from '../../services/tokens.js';
import { ApiError, ah } from '../../utils/ApiError.js';
import { decrypt, encrypt } from '../../utils/helpers.js';

const r = Router();
authenticator.options = { window: 1, step: 30, digits: 6 };

export const BCRYPT_ROUNDS = 12;
// hash of a random string — compared against when the email doesn't exist, so timing doesn't reveal valid emails
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-' + Math.random(), BCRYPT_ROUNDS);

export const zPassword = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(128)
  .refine((v) => /[a-z]/i.test(v) && /\d/.test(v), 'Use letters and at least one number');

const INVALID = () => ApiError.unauthorized('Email or password is incorrect', { code: 'INVALID_CREDENTIALS' });

/** Verify a TOTP code once: the same 30-second step can't be replayed. */
async function checkTotp(admin, code, field = 'totpSecretEnc') {
  const secret = decrypt(admin[field]);
  const delta = authenticator.checkDelta(String(code), secret);
  if (delta === null) return false;
  const step = Math.floor(Date.now() / 30_000) + delta;
  if (admin.totpLastStep && step <= admin.totpLastStep) return false;
  admin.totpLastStep = step;
  await admin.save();
  return true;
}

async function finishLogin(req, admin) {
  admin.failedLogins = 0;
  admin.lockUntil = undefined;
  admin.lastLoginAt = new Date();
  admin.lastLoginIp = req.ip;
  await admin.save();
  await logActivity({ admin, ip: req.ip }, 'settings', `${admin.name} signed in`);
  return { token: signAdmin(admin), admin: admin.toJSON() };
}

r.post(
  '/login',
  loginLimiter,
  validate({ body: z.object({ email: zEmail, password: z.string().min(1).max(128) }) }),
  ah(async (req, res) => {
    const { email, password } = req.valid.body;
    const admin = await Admin.findOne({ email }).select('+passwordHash +totpSecretEnc +totpLastStep');
    const ok = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);
    if (!admin || !admin.active) throw INVALID();
    if (admin.lockUntil && admin.lockUntil > new Date()) {
      const mins = Math.ceil((admin.lockUntil - Date.now()) / 60_000);
      throw new ApiError(423, `Too many failed attempts. Try again in ${mins} minute${mins > 1 ? 's' : ''}.`, { code: 'LOCKED' });
    }
    if (!ok) {
      admin.failedLogins = (admin.failedLogins ?? 0) + 1;
      if (admin.failedLogins >= env.LOGIN_MAX_ATTEMPTS) {
        admin.lockUntil = new Date(Date.now() + env.LOGIN_LOCK_MINUTES * 60_000);
        admin.failedLogins = 0;
      }
      await admin.save();
      throw INVALID();
    }
    if (admin.totpEnabled) return res.json({ twoFactor: true, ticket: signTicket(admin) });
    res.json(await finishLogin(req, admin));
  }),
);

r.post(
  '/2fa',
  twoFactorLimiter,
  validate({ body: z.object({ ticket: z.string().min(10).max(1000), code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code') }) }),
  ah(async (req, res) => {
    const p = verifyTicket(req.valid.body.ticket);
    const admin = await Admin.findById(p.sub).select('+totpSecretEnc +totpLastStep');
    if (!admin || !admin.active || !admin.totpEnabled || (admin.tokenVersion ?? 0) !== p.v) throw ApiError.unauthorized('Please sign in again', { code: 'INVALID_TOKEN' });
    if (!(await checkTotp(admin, req.valid.body.code))) throw ApiError.unauthorized('That code is not valid. Check your authenticator app.', { code: 'INVALID_CODE' });
    res.json(await finishLogin(req, admin));
  }),
);

/* ---------- signed-in routes ---------- */
r.use(requireAdmin);

r.get('/me', (req, res) => res.json({ admin: req.admin.toJSON() }));

r.put(
  '/me',
  validate({ body: z.object({ name: z.string().trim().min(2).max(80), email: zEmail }) }),
  ah(async (req, res) => {
    req.admin.name = req.valid.body.name;
    req.admin.email = req.valid.body.email;
    await req.admin.save();
    res.json({ admin: req.admin.toJSON() });
  }),
);

r.post(
  '/password',
  twoFactorLimiter,
  validate({ body: z.object({ current: z.string().min(1).max(128), next: zPassword }) }),
  ah(async (req, res) => {
    const admin = await Admin.findById(req.admin._id).select('+passwordHash');
    if (!(await bcrypt.compare(req.valid.body.current, admin.passwordHash))) throw ApiError.badRequest('Current password is incorrect', { code: 'INVALID_CREDENTIALS' });
    if (await bcrypt.compare(req.valid.body.next, admin.passwordHash)) throw ApiError.badRequest('Choose a password you have not used here');
    admin.passwordHash = await bcrypt.hash(req.valid.body.next, BCRYPT_ROUNDS);
    admin.passwordChangedAt = new Date();
    admin.tokenVersion = (admin.tokenVersion ?? 0) + 1; // every other session is signed out
    await admin.save();
    await logActivity(req, 'settings', 'Admin password changed');
    res.json({ token: signAdmin(admin), admin: admin.toJSON() });
  }),
);

r.post(
  '/logout-all',
  ah(async (req, res) => {
    req.admin.tokenVersion = (req.admin.tokenVersion ?? 0) + 1;
    await req.admin.save();
    await logActivity(req, 'settings', 'Signed out of all sessions');
    res.json({ ok: true });
  }),
);

/* ---------- TOTP 2FA ---------- */
r.post(
  '/2fa/setup',
  ah(async (req, res) => {
    if (req.admin.totpEnabled) throw ApiError.conflict('Two-factor is already on');
    const secret = authenticator.generateSecret(20);
    const admin = await Admin.findById(req.admin._id).select('+totpPendingEnc');
    admin.totpPendingEnc = encrypt(secret);
    await admin.save();
    const otpauth = authenticator.keyuri(admin.email, 'Toopshine Admin', secret);
    res.json({ secret, otpauth, qr: await QRCode.toDataURL(otpauth, { margin: 1, width: 220 }) });
  }),
);

r.post(
  '/2fa/enable',
  twoFactorLimiter,
  validate({ body: z.object({ code: z.string().regex(/^\d{6}$/) }) }),
  ah(async (req, res) => {
    const admin = await Admin.findById(req.admin._id).select('+totpPendingEnc +totpSecretEnc +totpLastStep');
    if (!admin.totpPendingEnc) throw ApiError.badRequest('Start the setup again');
    if (!(await checkTotp(admin, req.valid.body.code, 'totpPendingEnc'))) throw ApiError.badRequest('That code is not valid. Check the time on your phone.', { code: 'INVALID_CODE' });
    admin.totpSecretEnc = admin.totpPendingEnc;
    admin.totpPendingEnc = undefined;
    admin.totpEnabled = true;
    admin.tokenVersion = (admin.tokenVersion ?? 0) + 1;
    await admin.save();
    await logActivity(req, 'settings', 'Two-factor authentication turned on');
    res.json({ token: signAdmin(admin), admin: admin.toJSON() });
  }),
);

r.post(
  '/2fa/disable',
  twoFactorLimiter,
  validate({ body: z.object({ password: z.string().min(1).max(128), code: z.string().regex(/^\d{6}$/) }) }),
  ah(async (req, res) => {
    const admin = await Admin.findById(req.admin._id).select('+passwordHash +totpSecretEnc +totpLastStep');
    if (!admin.totpEnabled) throw ApiError.badRequest('Two-factor is not on');
    if (!(await bcrypt.compare(req.valid.body.password, admin.passwordHash))) throw ApiError.badRequest('Password is incorrect', { code: 'INVALID_CREDENTIALS' });
    if (!(await checkTotp(admin, req.valid.body.code))) throw ApiError.badRequest('That code is not valid', { code: 'INVALID_CODE' });
    admin.totpEnabled = false;
    admin.totpSecretEnc = undefined;
    admin.totpLastStep = undefined;
    admin.tokenVersion = (admin.tokenVersion ?? 0) + 1;
    await admin.save();
    await logActivity(req, 'settings', 'Two-factor authentication turned off');
    res.json({ token: signAdmin(admin), admin: admin.toJSON() });
  }),
);

export default r;
