// REST client: แนบ JWT ทุกคำขอ และต่ออายุด้วย refresh token อัตโนมัติเมื่อได้ 401
const BASE = import.meta.env?.VITE_API_URL || '';

/** แจ้งสถานะการเชื่อมต่อ: event 'change' มี detail.online (ใช้แสดงแถบ "ขาดการเชื่อมต่อ") */
export const netStatus = new EventTarget();
let online = true;
const setOnline = (v) => { if (v !== online) { online = v; netStatus.dispatchEvent(new CustomEvent('change', { detail: { online: v } })); } };
export const OFFLINE_MESSAGE = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่';
const KEY = 'salon-crm-auth';

/** ล็อกอินของพนักงานหมดอายุ: ยังอยู่หน้าเดิม (ฟอร์มที่กรอกไว้ไม่หาย) แล้ว <ReLogin> ถามรหัสใหม่ — event 'session-expired' */
let expired = false;
export const isSessionExpired = () => expired;
function markExpired() {
  if (authStore.get()?.user?.kind !== 'staff') { authStore.set(null); return; }
  if (expired) return;
  expired = true;
  window.dispatchEvent(new Event('session-expired'));
}
// ล็อกอินใหม่จากอีกแท็บแล้ว แท็บนี้ใช้ต่อได้เลย
if (typeof window !== 'undefined') window.addEventListener?.('storage', (e) => { if (e.key === KEY) { expired = false; window.dispatchEvent(new Event('auth-changed')); } });

export const authStore = {
  get() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } },
  set(v) { expired = false; if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); window.dispatchEvent(new Event('auth-changed')); },
};

const STATUS_MESSAGE = {
  0: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้',
  401: 'หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่',
  403: 'ไม่มีสิทธิ์ทำรายการนี้',
  404: 'ไม่พบข้อมูลที่ต้องการ',
  413: 'ไฟล์ใหญ่เกินไป',
  429: 'ทำรายการบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่',
};
/** ข้อความภาษาไทยเมื่อเซิร์ฟเวอร์ไม่ได้ส่งข้อความมา (ห้ามโชว์ "HTTP 429" ให้ผู้ใช้) */
export const statusMessage = (status) => STATUS_MESSAGE[status]
  || (status >= 500 ? 'เซิร์ฟเวอร์ขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง' : `ทำรายการไม่สำเร็จ (${status})`);

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || statusMessage(status));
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
    // ออกจากระบบเฉพาะเมื่อ token ใช้ไม่ได้จริง — เซิร์ฟเวอร์ยุ่ง (429/5xx) ให้ลองใหม่ได้โดยไม่ต้อง login ใหม่
    if (!r.ok) { if (r.status === 401 || r.status === 403) { markExpired(); throw new ApiError(401, {}); } throw new ApiError(r.status, body); }
    authStore.set(body);
    return body;
  }).finally(() => { refreshing = null; });
  return refreshing;
}

export async function api(path, { method = 'GET', body, form, retry = true } = {}) {
  // หมดอายุแล้ว: ไม่ยิงซ้ำ (หน้าโต๊ะดึงข้อมูลทุก 5 วินาที) จนกว่าจะล็อกอินใหม่
  if (expired && !path.startsWith('/auth/')) throw new ApiError(401, {});
  const auth = authStore.get();
  const headers = {};
  if (auth?.accessToken) headers.Authorization = `Bearer ${auth.accessToken}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, { method, headers, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  } catch {
    setOnline(false);
    throw new ApiError(0, { error: { code: 'NETWORK', message: OFFLINE_MESSAGE } });
  }
  setOnline(true);
  if (res.status === 401 && retry && auth?.refreshToken && !path.startsWith('/auth/')) {
    await refresh();
    return api(path, { method, body, form, retry: false });
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const assetUrl = (u) => (!u ? null : u.startsWith('http') ? u : `${BASE}${u}`);
