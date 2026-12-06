import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const ISSUER = 'teamgenix-api';
const AUDIENCE = 'teamgenix-admin';
const ALG = 'HS256';

/** Session token. `v` = tokenVersion: bumping it (password change, sign out everywhere) kills all old tokens. */
export const signAdmin = (admin) =>
  jwt.sign({ sub: String(admin._id), typ: 'admin', v: admin.tokenVersion ?? 0 }, env.JWT_ADMIN_SECRET, { expiresIn: env.JWT_ADMIN_TTL, issuer: ISSUER, audience: AUDIENCE, algorithm: ALG });

export function verifyAdmin(token) {
  const p = jwt.verify(token, env.JWT_ADMIN_SECRET, { issuer: ISSUER, audience: AUDIENCE, algorithms: [ALG] });
  if (p.typ !== 'admin') throw ApiError.unauthorized('Invalid session', { code: 'INVALID_TOKEN' });
  return p;
}

/** 5-minute ticket proving the password step passed; only usable for the 2FA step. */
export const signTicket = (admin) => jwt.sign({ sub: String(admin._id), typ: '2fa', v: admin.tokenVersion ?? 0 }, env.JWT_ADMIN_SECRET, { expiresIn: '5m', issuer: ISSUER, audience: AUDIENCE, algorithm: ALG });

export function verifyTicket(token) {
  const p = jwt.verify(token, env.JWT_ADMIN_SECRET, { issuer: ISSUER, audience: AUDIENCE, algorithms: [ALG] });
  if (p.typ !== '2fa') throw ApiError.unauthorized('Your sign-in step expired, please start again', { code: 'INVALID_TOKEN' });
  return p;
}
