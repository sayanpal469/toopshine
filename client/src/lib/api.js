/* Public store API. In development Vite proxies /api to the backend (vite.config.js);
   in production set VITE_API_URL to the API's https origin. */
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const BASE = `${API_URL}/api/v1/public`;

export class ApiError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function publicApi(path, { method = 'GET', body, timeout = 15000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'omit',
      signal: ctrl.signal,
    });
  } catch {
    throw new ApiError(0, 'Can’t reach the store right now. Check your connection and try again.', 'NETWORK');
  } finally {
    clearTimeout(t);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error ?? {};
    throw new ApiError(res.status, e.message ?? 'Something went wrong. Please try again.', e.code, e.details);
  }
  return data;
}
