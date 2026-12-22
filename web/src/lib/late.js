// ลูกค้ามาสาย: 15 นาที = เตือน (โทรตาม), 30 นาที = ให้พนักงานเลือก รอต่อ / เลื่อนเวลา / ไม่มาตามนัด — ระบบไม่ยกเลิกเอง
import { minutes } from './format.js';

export const LATE_AFTER = 15;
export const OVERDUE_AFTER = 30;

/** late_minutes จาก API (ติดลบ = ยังไม่ถึงเวลา, null = ไม่ใช่นัดที่รออยู่) → null | 'late' | 'overdue' */
export const lateLevel = (m) => (m == null || m < LATE_AFTER ? null : m < OVERDUE_AFTER ? 'late' : 'overdue');
export const lateText = (m) => (m >= 1440 ? 'เลยวันนัดแล้ว' : `สาย ${minutes(m)}`);

/** นัดวันนี้ที่น่าจะเป็นคนที่มานั่งโต๊ะนี้: นัดของโต๊ะนี้ก่อน แล้วนัดที่ยังไม่จัดโต๊ะซึ่งใกล้เวลา (±60 นาที) — ไม่เกิน 3 */
export function arrivals(appointments, tableNumber) {
  const waiting = (appointments || []).filter((a) => ['PENDING', 'CONFIRMED'].includes(a.status) && a.late_minutes != null);
  return [
    ...waiting.filter((a) => a.table_number === tableNumber),
    ...waiting.filter((a) => !a.table_number && Math.abs(a.late_minutes) <= 60),
  ].slice(0, 3);
}
