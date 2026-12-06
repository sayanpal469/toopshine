import { Admin } from '../models/index.js';
import { verifyAdmin } from '../services/tokens.js';
import { ApiError } from '../utils/ApiError.js';

const bearer = (req) => {
  const h = req.headers.authorization ?? '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : null;
};

/** Requires a valid admin session. Re-checks the account on every request (disabled / password changed → out). */
export async function requireAdmin(req, _res, next) {
  try {
    const token = bearer(req);
    if (!token) throw ApiError.unauthorized();
    const p = verifyAdmin(token);
    const admin = await Admin.findById(p.sub);
    if (!admin || !admin.active) throw ApiError.unauthorized('Account disabled', { code: 'INVALID_TOKEN' });
    if ((admin.tokenVersion ?? 0) !== (p.v ?? 0)) throw ApiError.unauthorized('Session expired, please sign in again', { code: 'TOKEN_EXPIRED' });
    req.admin = admin;
    next();
  } catch (e) {
    next(e);
  }
}
