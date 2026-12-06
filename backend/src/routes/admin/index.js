import { Router } from 'express';
import { requireAdmin } from '../../middleware/auth.js';
import auth from './auth.js';
import catalog from './catalog.js';
import content from './content.js';
import sales from './sales.js';

const r = Router();

// admin responses must never be cached by browsers or proxies
r.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

r.use('/auth', auth);
r.use(requireAdmin, catalog, sales, content);

export default r;
