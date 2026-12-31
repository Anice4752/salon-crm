// เวลารับจองแยกตามวันในสัปดาห์ (config.shopHours; ค่าเริ่มต้น จันทร์–เสาร์ 10:00–20:00, อาทิตย์ 13:00–20:00)
// นัดจองได้เมื่อ เวลาเริ่ม >= เปิด และ เวลาเริ่ม + เวลาบริการรวม <= ปิด (ตามเวลาไทย)
import { config, parseShopHours } from '../config.js';
import { HttpError } from './errors.js';
import { isRealDateTime } from './validate.js';

export { parseShopHours };

const DAY_NAMES = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** เวลาเปิด-ปิดของวันที่ (YYYY-MM-DD) หรือ null ถ้าร้านปิด */
export function hoursFor(dateYMD) {
  const [y, mo, d] = dateYMD.split('-').map(Number);
  return config.shopHours[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()] || null;
}

/** วันที่และนาทีของวันตามเวลาไทย — เวลาที่มี offset/Z แปลงเป็นเวลาไทย; ไม่มี offset ถือเป็นเวลาไทยอยู่แล้ว */
export function localParts(start) {
  const s = String(start);
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
    const t = new Date(s);
    if (Number.isNaN(t.getTime())) return null;
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: config.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(t).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
  }
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})/);
  // วัน/เวลาต้องมีจริง (ไม่รับ 02-30, 99:99) ไม่งั้นไปพังที่ฐานข้อมูลเป็น 500
  return m && isRealDateTime(`${m[1]}T${m[2]}:${m[3]}`) ? { date: m[1], minutes: Number(m[2]) * 60 + Number(m[3]) } : null;
}

const pad = (n) => String(n).padStart(2, '0');

/** เวลาไทยแบบ 'YYYY-MM-DD HH:MM:00' สำหรับบันทึกลง appointments.appointment_time (timestamp ไม่มี timezone) */
export function localTimestamp(start) {
  const p = localParts(start);
  return p ? `${p.date} ${pad(Math.floor(p.minutes / 60))}:${pad(p.minutes % 60)}:00` : null;
}

/** ข้อความเวลาทำการ เช่น "จันทร์–เสาร์ 10:00–20:00 น. อาทิตย์ 13:00–20:00 น." */
export function shopHoursText() {
  const groups = [];
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const h = config.shopHours[d];
    const key = h ? `${h.open}–${h.close}` : null;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.days.push(d); else groups.push({ key, days: [d] });
  }
  return groups.filter((g) => g.key).map((g) => {
    const names = g.days.length > 1 ? `${DAY_NAMES[g.days[0]]}–${DAY_NAMES[g.days[g.days.length - 1]]}` : DAY_NAMES[g.days[0]];
    return `${names} ${g.key} น.`;
  }).join(' ');
}

/** วันไกลสุดที่จองได้ (YYYY-MM-DD ตามเวลาไทย) */
export function lastBookingDay(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now.getTime() + config.bookingMaxDays * 864e5));
}
/** กันปีผิด: พิมพ์ พ.ศ. ในช่อง ค.ศ. แล้วได้นัดอีก 543 ปี */
export function assertNotTooFar(start) {
  const p = localParts(start);
  if (p && p.date > lastBookingDay()) throw new HttpError(400, `วันที่ไกลเกินไป จองล่วงหน้าได้ไม่เกิน ${config.bookingMaxDays} วัน — ตรวจปีอีกครั้ง (ใช้ปี ค.ศ. เช่น ${new Date().getFullYear()})`, 'TOO_FAR');
}

/** นัดเริ่ม start ใช้เวลา minutes นาที ต้องอยู่ในเวลาทำการของวันนั้น — ไม่ใช่ → 400 OUTSIDE_HOURS */
export function assertWithinHours(start, minutes) {
  const p = localParts(start);
  if (!p) throw new HttpError(400, 'เวลานัดไม่ถูกต้อง', 'BAD_REQUEST');
  const h = hoursFor(p.date);
  if (!h || p.minutes < toMin(h.open) || p.minutes + Number(minutes || 0) > toMin(h.close)) {
    throw new HttpError(400, `ร้านรับนัด ${shopHoursText()} และบริการต้องเสร็จก่อนร้านปิด`, 'OUTSIDE_HOURS');
  }
}
