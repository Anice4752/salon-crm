// ตรรกะปฏิทินรายเดือน: ใช้ UTC ล้วนเพื่อเลี่ยงปัญหาเขตเวลา วันที่เป็นสตริง YYYY-MM-DD
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

function gridBounds(year, month) {
  const first = Date.UTC(year, month, 1);
  const last = Date.UTC(year, month + 1, 0);
  const start = first - new Date(first).getUTCDay() * DAY;
  const end = last + (6 - new Date(last).getUTCDay()) * DAY;
  return { start, end };
}

export function monthGrid(year, month) {
  const { start, end } = gridBounds(year, month);
  const rows = [];
  for (let t = start; t <= end; t += 7 * DAY) {
    rows.push(Array.from({ length: 7 }, (_, i) => {
      const d = new Date(t + i * DAY);
      return { date: iso(t + i * DAY), inMonth: d.getUTCMonth() === month && d.getUTCFullYear() === year };
    }));
  }
  return rows;
}

export function monthRange(year, month) {
  const { start, end } = gridBounds(year, month);
  return { from: iso(start), to: iso(end + DAY) };
}

export function shiftMonth(year, month, delta) {
  const d = new Date(Date.UTC(year, month + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

const localDay = (t) => new Date(t).toLocaleDateString('sv-SE');

export function groupByDay(appointments) {
  const out = {};
  const sorted = [...appointments].sort((a, b) => new Date(a.appointment_time) - new Date(b.appointment_time));
  for (const a of sorted) (out[localDay(a.appointment_time)] ||= []).push(a);
  return out;
}

/** นัดที่ยังนับอยู่ (ไม่ได้ยกเลิก และไม่ใช่ลูกค้าไม่มา) */
export const isOn = (a) => !['CANCELLED', 'NO_SHOW'].includes(a.status);

export function visibleChips(dayAppointments, max = 3) {
  const ordered = [
    ...dayAppointments.filter(isOn),
    ...dayAppointments.filter((a) => !isOn(a)),
  ];
  return { shown: ordered.slice(0, max), more: Math.max(0, ordered.length - max) };
}

const pad = (n) => String(n).padStart(2, '0');

/** วันที่ที่ควรเลือกเมื่อเปลี่ยนไปเดือนนี้: วันนี้ถ้าอยู่ในเดือนนั้น ไม่งั้นวันที่ 1 */
export function dayForMonth(year, month, todayStr) {
  const prefix = `${year}-${pad(month + 1)}`;
  return todayStr.startsWith(prefix) ? todayStr : `${prefix}-01`;
}

/** กันค่าจากช่องวันที่ที่พิมพ์ปีไม่ครบ/เกิน */
export const isSaneDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number(s.slice(0, 4)) >= 1000;
