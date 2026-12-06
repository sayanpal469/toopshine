import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';

/* One-domain deployment: this API also serves the two built frontends.
     /          → client/dist  (store)
     /admin     → admin/dist   (admin panel, built with base '/admin/')
   Paths are relative to the repo root; override with CLIENT_DIST / ADMIN_DIST.
   If a dist folder is missing (e.g. local dev with Vite) nothing is mounted for it. */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CLIENT_DIST = path.resolve(process.env.CLIENT_DIST || path.join(root, 'client/dist'));
const ADMIN_DIST = path.resolve(process.env.ADMIN_DIST || path.join(root, 'admin/dist'));

const readIndex = (dir) => {
  const file = path.join(dir, 'index.html');
  return existsSync(file) ? readFileSync(file, 'utf8') : null;
};

/** sha256 hashes of inline <script> blocks, so the CSP can allow exactly those (admin's theme bootstrap). */
const inlineScriptHashes = (...htmls) =>
  htmls
    .filter(Boolean)
    .flatMap((html) => [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]))
    .filter((code) => code.trim())
    .map((code) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);

// hashed build output never changes → cache for a year; everything else briefly
const setCacheHeaders = (res, file) => {
  if (/[\\/]assets[\\/]/.test(file)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  else if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
  else res.setHeader('Cache-Control', 'public, max-age=86400');
};

const hasExtension = (p) => /\.[a-z0-9]+$/i.test(p);

export function mountFrontends(app) {
  const clientHtml = readIndex(CLIENT_DIST);
  const adminHtml = readIndex(ADMIN_DIST);
  if (!clientHtml && !adminHtml) return { client: false, admin: false };

  // pages need scripts/styles/images, plus Razorpay Checkout (script + iframe) on the store
  const razorpay = 'https://*.razorpay.com';
  const pageHelmet = helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", razorpay, ...inlineScriptHashes(clientHtml, adminHtml)],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", razorpay],
        frameSrc: ["'self'", razorpay],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'", razorpay],
        frameAncestors: ["'self'"],
        ...(env.isProd ? { upgradeInsecureRequests: [] } : {}),
      },
    },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // bank / UPI pages may open from the checkout
    strictTransportSecurity: env.isProd ? { maxAge: 63072000, includeSubDomains: true, preload: true } : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });

  const sendIndex = (html, { noindex = false } = {}) => (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (hasExtension(req.path)) return next(); // a missing file is a 404, not the app
    res.setHeader('Cache-Control', 'no-cache');
    if (noindex) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.type('html').send(html);
  };

  if (adminHtml) {
    app.use('/admin', pageHelmet, express.static(ADMIN_DIST, { index: false, setHeaders: setCacheHeaders }));
    app.use('/admin', pageHelmet, sendIndex(adminHtml, { noindex: true }));
  }
  if (clientHtml) {
    app.use(pageHelmet, express.static(CLIENT_DIST, { index: false, setHeaders: setCacheHeaders }));
    app.use(pageHelmet, sendIndex(clientHtml));
  }
  return { client: !!clientHtml, admin: !!adminHtml };
}
