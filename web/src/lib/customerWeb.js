// สมัครสมาชิกมีทางเดียวคือเว็บลูกค้า (spec 2026-12-08 redesign ส่วนที่ 5) — QR หน้าร้านและหน้า /register ของเว็บนี้ส่งไปที่นั่น
export const DEFAULT_CUSTOMER_WEB_URL = 'https://salon-crm-customer-web.vercel.app';

/** ลิงก์หน้าสมัครสมาชิกของเว็บลูกค้า (ตั้งเว็บอื่นได้ด้วย VITE_CUSTOMER_WEB_URL) */
export function customerRegisterUrl(env = import.meta.env || {}) {
  return `${(env.VITE_CUSTOMER_WEB_URL || DEFAULT_CUSTOMER_WEB_URL).replace(/\/+$/, '')}/register.html`;
}
