// REST client: แนบ JWT ทุกคำขอ และต่ออายุด้วย refresh token อัตโนมัติเมื่อได้ 401
const BASE = import.meta.env.VITE_API_URL || '';
const KEY = 'salon-crm-auth';

export const authStore = {
  get() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } },
  set(v) { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); window.dispatchEvent(new Event('auth-changed')); },
};

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || `HTTP ${status}`);
    this.status = status;
    this.code = body?.error?.code;
    this.details = body?.error?.details;
  }
}

let refreshing = null;
async function refresh() {
  const auth = authStore.get();
  if (!auth?.refreshToken) throw new ApiError(401, {});
  refreshing ??= fetch(`${BASE}/api/auth/refresh`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: auth.refreshToken }),
  }).then(async (r) => {
    const body = await r.json().catch(() => ({}));
    if (!r.ok) { authStore.set(null); throw new ApiError(r.status, body); }
    authStore.set(body);
    return body;
  }).finally(() => { refreshing = null; });
  return refreshing;
}

export async function api(path, { method = 'GET', body, form, retry = true } = {}) {
  const auth = authStore.get();
  const headers = {};
  if (auth?.accessToken) headers.Authorization = `Bearer ${auth.accessToken}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}/api${path}`, { method, headers, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  if (res.status === 401 && retry && auth?.refreshToken && !path.startsWith('/auth/')) {
    await refresh();
    return api(path, { method, body, form, retry: false });
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const assetUrl = (u) => (!u ? null : u.startsWith('http') ? u : `${BASE}${u}`);
