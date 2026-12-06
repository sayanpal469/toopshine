import { z } from 'zod';
import { ApiError } from '../utils/ApiError.js';

/**
 * Validate body / query / params with zod. Unknown keys are stripped (no mass assignment).
 * Parsed values land on req.valid.* (Express 5 makes req.query read-only).
 */
export const validate =
  ({ body, query, params } = {}) =>
  (req, _res, next) => {
    req.valid = req.valid ?? {};
    for (const [key, schema] of Object.entries({ body, query, params })) {
      if (!schema) continue;
      const r = schema.safeParse(req[key] ?? {});
      if (!r.success) {
        const details = r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
        const f = details[0];
        return next(new ApiError(422, f ? `${f.path ? f.path + ': ' : ''}${f.message}` : 'Invalid input', { code: 'VALIDATION_ERROR', details }));
      }
      req.valid[key] = r.data;
    }
    next();
  };

/* ---------- reusable pieces ---------- */
export const zText = (max = 500) => z.string().trim().max(max);
export const zReqText = (max = 200, label = 'This field') => z.string().trim().min(1, `${label} is required`).max(max);
export const zKey = z.string().trim().min(1).max(80).regex(/^[a-z0-9][a-z0-9-]*$/i, 'Invalid id');
export const zKeyParam = z.object({ id: zKey });
export const zSlug = z.string().trim().toLowerCase().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes');
export const zPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, ''))
  .transform((v) => (v.length === 12 && v.startsWith('91') ? v.slice(2) : v.length === 11 && v.startsWith('0') ? v.slice(1) : v))
  .refine((v) => /^[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit mobile number');
export const zPincode = z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode');
export const zEmail = z.string().trim().toLowerCase().max(160).email('Enter a valid email');
export const zOptEmail = z.union([zEmail, z.literal('')]).optional().default('');
export const zGstin = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^\d{2}[A-Z0-9]{13}$/, 'GSTIN must be 15 characters');
export const zOptGstin = z.union([zGstin, z.literal('')]).optional().default('');
export const zMoney = z.coerce.number().int('Use whole rupees').min(0).max(10_000_000);
export const zQty = z.coerce.number().int().min(1).max(100_000);
export const zDate = z.coerce.date();
/** Image references: our own seeded paths, uploaded media, or https URLs. No javascript:/data: URLs. */
export const zImage = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || /^\/(products|images|media)\/[\w./-]+$/.test(v) || /^https:\/\/[\w.-]+(:\d+)?\/[\w./%-]*$/.test(v) || /^http:\/\/localhost(:\d+)?\/media\/[\w./-]+$/.test(v), 'Invalid image URL');
/** In-site links for CTA buttons: relative paths or https only. */
export const zLink = z
  .string()
  .trim()
  .max(300)
  .refine((v) => /^\/[\w\-./?=&#%]*$/.test(v) || /^https:\/\/[^\s"'<>]+$/.test(v), 'Use a site path like /shop or an https link');
export const zIds = z.array(zKey).min(1).max(500);
