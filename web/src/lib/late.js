// ลูกค้ามาสาย: 15 นาที = เตือน (โทรตาม), 30 นาที = ให้พนักงานเลือก รอต่อ / เลื่อนเวลา / ไม่มาตามนัด — ลืมกด ระบบปิดเป็น "ไม่มาตามนัด" เองเมื่อเลยช่วงนัด (อย่างน้อย 60 นาที)
import { minutes } from './format.js';

export const LATE_AFTER = 15;
export const OVERDUE_AFTER = 30;

/** late_minutes จาก API (ติดลบ = ยังไม่ถึงเวลา, null = ไม่ใช่นัดที่รออยู่) → null | 'late' | 'overdue' */
export const lateLevel = (m) => (m == null || m < LATE_AFTER ? null : m < OVERDUE_AFTER ? 'late' : 'overdue');
export const lateText = (m) => (m >= 1440 ? 'เลยวันนัดแล้ว' : `สาย ${minutes(m)}`);

const isWaiting = (a) => ['PENDING', 'CONFIRMED'].includes(a.status) && a.late_minutes != null;

/** ยังไม่จัดโต๊ะ หรือโต๊ะที่จองไว้ถูกปิดใช้งานไปแล้ว */
const needsTable = (a) => !a.table_number || a.table_active === false;

/** นัดวันนี้ที่ยังรอลูกค้าอยู่แต่ยังไม่มีโต๊ะ — หน้าโต๊ะต้องแสดงด้วย ไม่งั้นไม่มีใครเห็นการจองนี้ */
export const withoutTable = (appointments) => (appointments || []).filter((a) => isWaiting(a) && needsTable(a));

/** นัดวันนี้ที่น่าจะเป็นคนที่มานั่งโต๊ะนี้: นัดของโต๊ะนี้ก่อน แล้วนัดที่ยังไม่จัดโต๊ะซึ่งใกล้เวลา (±60 นาที) — ไม่เกิน 3 */
export function arrivals(appointments, tableNumber) {
  const waiting = (appointments || []).filter(isWaiting);
  return [
    ...waiting.filter((a) => a.table_number === tableNumber),
    ...waiting.filter((a) => needsTable(a) && a.table_number !== tableNumber && Math.abs(a.late_minutes) <= 60),
  ].slice(0, 3);
}
