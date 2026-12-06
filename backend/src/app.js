import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { dbReady } from './config/db.js';
import { errorHandler, notFound } from './middleware/error.js';
import { apiLimiter, sanitizeRequest } from './middleware/security.js';
import adminRoutes from './routes/admin/index.js';
import publicRoutes from './routes/public/index.js';
import webhookRoutes from './routes/webhooks.js';
import { serveMedia } from './services/media.js';
import { mountFrontends } from './static.js';
import { ApiError } from './utils/ApiError.js';
import { logger } from './utils/logger.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.trustProxy ? 1 : false); // correct client IPs behind one proxy (for rate limits)
  app.set('query parser', 'simple'); // ?a[b]=1 stays a string — no nested objects from query strings

  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => !req.url.startsWith('/api/') }, // log API calls only (not pages, assets, images)
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
      serializers: { req: (req) => ({ method: req.method, url: req.url.split('?')[0] }), res: (res) => ({ status: res.statusCode }) },
    }),
  );

  // API serves JSON + images → strictest CSP. Frontend pages get their own policy in static.js
  app.use(
    helmet({
      contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      strictTransportSecurity: env.isProd ? { maxAge: 63072000, includeSubDomains: true, preload: true } : false,
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );

  const allowed = new Set(env.corsOrigins);
  // CORS only guards the API + images. Pages/assets are same-origin; Vite's crossorigin tags still send Origin.
  app.use(
    ['/api', '/media'],
    cors({
      origin(origin, cb) {
        // no Origin = same-origin, curl or server-to-server
        if (!origin || allowed.has(origin.replace(/\/+$/, ''))) return cb(null, true);
        cb(new ApiError(403, 'Origin not allowed', { code: 'CORS' }));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: false, // auth is a bearer header, never a cookie → no CSRF surface
      maxAge: 86400,
    }),
  );
  app.use(compression());

  app.get('/health', (_req, res) => {
    const ok = dbReady();
    res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded' });
  });

  app.get('/media/*key', serveMedia);
  app.head('/media/*key', serveMedia);

  app.use('/api', (_req, _res, next) => (dbReady() ? next() : next(ApiError.unavailable('The store is starting up. Please try again shortly.'))));
  // payment webhooks need the raw body for signature checks → mounted before the JSON parser
  app.use('/api/v1/webhooks', webhookRoutes);
  app.use('/api', express.json({ limit: '200kb', strict: true }), sanitizeRequest, apiLimiter);
  app.use('/api/v1/public', publicRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use('/api', notFound); // unknown API paths stay JSON 404s, never the store page

  // production: the same server also serves the store (/) and the admin panel (/admin)
  const frontends = mountFrontends(app);
  if (!frontends.client) app.get('/', (_req, res) => res.json({ name: 'TeamGenix API', version: 'v1' }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
