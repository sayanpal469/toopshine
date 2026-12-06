/** Public URLs. Set VITE_* in .env at build time.
 *  In development VITE_API_URL can stay empty: Vite proxies /api and /media to the API (vite.config.js). */
// production: the store is served from the same domain as the admin (/ vs /admin)
export const CLIENT_SITE_URL = (import.meta.env.VITE_CLIENT_SITE_URL || (import.meta.env.PROD ? window.location.origin : 'http://localhost:5173')).replace(/\/+$/, '');
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
