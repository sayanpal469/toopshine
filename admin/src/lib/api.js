import { API_URL } from '@/config';

/* Thin fetch wrapper for the admin API.
   - bearer token from the session store (never a cookie → no CSRF)
   - 401 → signs out
   - errors carry the server's safe message */

let getToken = () => null;
let onUnauthorized = () => {};
export function configureApi(opts) {
  getToken = opts.getToken;
  onUnauthorized = opts.onUnauthorized;
}

export class ApiError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const BASE = `${API_URL}/api/v1/admin`;

export async function request(path, { method = 'GET', body, signal, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body), signal, credentials: 'omit', cache: 'no-store' });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(0, 'Can’t reach the server. Check your connection.', 'NETWORK');
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error ?? {};
    if (res.status === 401 && auth && token) onUnauthorized(err.message);
    throw new ApiError(res.status, err.message ?? `Request failed (${res.status})`, err.code, err.details);
  }
  return data;
}

export const api = {
  get: (p, o) => request(p, o),
  post: (p, body) => request(p, { method: 'POST', body }),
  put: (p, body) => request(p, { method: 'PUT', body }),
  patch: (p, body) => request(p, { method: 'PATCH', body }),
  del: (p) => request(p, { method: 'DELETE' }),
};

/** Upload image files; returns their public URLs. */
export async function uploadImages(files) {
  const fd = new FormData();
  [...files].forEach((f) => fd.append('files', f));
  const { files: out } = await request('/media', { method: 'POST', body: fd });
  return out.map((f) => f.url);
}
