import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { Media } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { randomToken, slugify } from '../utils/helpers.js';

/* Images are stored in MongoDB (≤ MAX_IMAGE_MB each) and served at /media/<key>.
   SVG is refused on purpose: it can carry scripts. */
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_IMAGE_MB * 1024 * 1024, files: 8, fields: 4, parts: 12 },
});

/** Detect the real type from magic bytes — never trust the browser's mimetype or extension. */
export function sniff(buf) {
  if (!buf || buf.length < 12) return null;
  const hex = buf.subarray(0, 8).toString('hex');
  if (hex.startsWith('ffd8ff')) return 'image/jpeg';
  if (hex === '89504e470d0a1a0a') return 'image/png';
  if (hex.startsWith('47494638')) return 'image/gif';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

export async function saveImage(file, by) {
  if (!file?.buffer?.length) throw ApiError.badRequest('No file uploaded');
  const type = sniff(file.buffer);
  if (!type) throw ApiError.badRequest('Only JPEG, PNG, WebP or GIF images are allowed');
  const d = new Date();
  const base = slugify(path.parse(file.originalname || 'image').name).slice(0, 40) || 'image';
  const key = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${randomToken(8)}-${base}.${TYPES[type]}`;
  await Media.create({ key, contentType: type, size: file.buffer.length, data: file.buffer, originalName: String(file.originalname ?? '').slice(0, 120), uploadedBy: by });
  return { url: `${env.API_PUBLIC_URL.replace(/\/+$/, '')}/media/${key}`, key, size: file.buffer.length, contentType: type };
}

export async function serveMedia(req, res, next) {
  try {
    const key = Array.isArray(req.params.key) ? req.params.key.join('/') : String(req.params.key ?? '');
    if (!/^\d{4}\/\d{2}\/[\w-]+\.(jpg|png|webp|gif)$/.test(key)) throw ApiError.notFound();
    const m = await Media.findOne({ key }).lean();
    if (!m) throw ApiError.notFound();
    res.set({
      'Content-Type': m.contentType,
      'Content-Length': m.size,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    if (req.method === 'HEAD') return res.end();
    res.end(m.data.buffer ? Buffer.from(m.data.buffer) : m.data);
  } catch (e) {
    next(e);
  }
}
