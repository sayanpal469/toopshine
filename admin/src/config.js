/** Public URLs. Set VITE_* in .env at build time.
 *  In development VITE_API_URL can stay empty: Vite proxies /api and /media to the API (vite.config.js). */
export const CLIENT_SITE_URL = import.meta.env.VITE_CLIENT_SITE_URL || 'http://localhost:5173';
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
