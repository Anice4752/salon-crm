import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// ตั้งค่าใน .env: EXPO_PUBLIC_API_URL=http://<IP เครื่องที่รัน server>:4000
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
const KEY = 'salon-crm-auth';

// เก็บ token ใน SecureStore (เข้ารหัสบนเครื่อง) — บนเว็บใช้ localStorage แทน
const storage = {
  async get() {
    const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    try { return raw ? JSON.parse(raw) : null; } catch { return null; }
  },
  async set(v) {
    if (Platform.OS === 'web') { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); return; }
    if (v) await SecureStore.setItemAsync(KEY, JSON.stringify(v)); else await SecureStore.deleteItemAsync(KEY);
  },
};

let current = null;
const listeners = new Set();
export const authStore = {
  async load() { current = await storage.get(); return current; },
  get: () => current,
  async set(v) { current = v; await storage.set(v); listeners.forEach((l) => l(v)); },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

const STATUS_MESSAGE = {
  0: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้',
  401: 'กรุณาเข้าสู่ระบบใหม่',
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
    this.status = status; this.code = body?.error?.code; this.details = body?.error?.details;
  }
}

let refreshing = null;
async function refresh() {
  const auth = authStore.get();
  refreshing ??= fetch(`${API_URL}/api/auth/refresh`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: auth?.refreshToken }),
  }).then(async (r) => {
    const body = await r.json().catch(() => ({}));
    // ออกจากระบบเฉพาะเมื่อ token ใช้ไม่ได้จริง — เซิร์ฟเวอร์ยุ่ง (429/5xx) ให้ลองใหม่ได้โดยไม่ต้อง login ใหม่
    if (!r.ok) { if (r.status === 401 || r.status === 403) await authStore.set(null); throw new ApiError(r.status, body); }
    await authStore.set(body);
    return body;
  }).finally(() => { refreshing = null; });
  return refreshing;
}

export async function api(path, { method = 'GET', body, form, retry = true } = {}) {
  const auth = authStore.get();
  const headers = {};
  if (auth?.accessToken) headers.Authorization = `Bearer ${auth.accessToken}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`${API_URL}/api${path}`, { method, headers, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  } catch {
    throw new ApiError(0, null);
  }
  if (res.status === 401 && retry && auth?.refreshToken && !path.startsWith('/auth/')) {
    await refresh();
    return api(path, { method, body, form, retry: false });
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const assetUrl = (u) => (!u ? null : u.startsWith('http') ? u : `${API_URL}${u}`);
