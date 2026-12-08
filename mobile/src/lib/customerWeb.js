// สมัครสมาชิกมีทางเดียวคือเว็บลูกค้า (spec 2026-12-08 redesign ส่วนที่ 5) — ตั้งเว็บอื่นได้ด้วย EXPO_PUBLIC_CUSTOMER_WEB_URL
export const CUSTOMER_WEB_URL = 'https://salon-crm-customer-web.vercel.app';

/** ลิงก์หน้าสมัครสมาชิกของเว็บลูกค้า */
// Expo แทนค่าเฉพาะการเขียน process.env.EXPO_PUBLIC_… ตรง ๆ จึงอ่านแบบนั้นใน default
export function registerUrl(env = { EXPO_PUBLIC_CUSTOMER_WEB_URL: process.env.EXPO_PUBLIC_CUSTOMER_WEB_URL }) {
  return `${(env.EXPO_PUBLIC_CUSTOMER_WEB_URL || CUSTOMER_WEB_URL).replace(/\/+$/, '')}/register.html`;
}
