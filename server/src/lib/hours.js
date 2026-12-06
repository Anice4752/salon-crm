import { config } from '../config.js';

const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** เวลานัดอยู่ในช่วงเวลาเปิดร้านหรือไม่ (เวลาเริ่ม >= เปิด และ < ปิด ตามเวลาไทย) */
export function withinShopHours(isoString) {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return false;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: config.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).map((p) => [p.type, p.value]));
  const m = Number(parts.hour) * 60 + Number(parts.minute);
  return m >= toMin(config.shopOpen) && m < toMin(config.shopClose);
}

export const shopHoursText = () => `${config.shopOpen}–${config.shopClose} น.`;
