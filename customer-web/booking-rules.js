/* กติกาเวลาจองฝั่งเว็บ (ตรงกับ server: lib/hours.js + lib/availability.js) — ไม่แตะ DOM ใช้ได้ทั้งเบราว์เซอร์และเทสต์
 *  slotsFor(date, hours, minutes, step=30)   เวลาเริ่มที่บริการเสร็จทันก่อนร้านปิด (hours[วันในสัปดาห์] = {open, close} | null)
 *  freeSlots(slots, busy, staffId, minutes, stylistIds)  ตัดเวลาที่ช่างไม่ว่าง ("ไม่ระบุช่าง" ต้องเหลือช่างว่าง 1 คน)
 *  draftToStorage / draftFromStorage / emptyDraft  ร่างการจอง (รวมโต๊ะ) ที่เก็บใน sessionStorage
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MY88BookingRules = api;
})(typeof window !== 'undefined' ? window : globalThis, () => {
  const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + (m || 0); };
  const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  const weekday = (ymd) => new Date(ymd + 'T00:00:00Z').getUTCDay();

  function slotsFor(dateYMD, hours, minutes, stepMin = 30) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateYMD || ''))) return [];
    const day = (hours || [])[weekday(dateYMD)];
    if (!day) return [];
    const out = [];
    for (let m = toMin(day.open); m + minutes <= toMin(day.close); m += stepMin) out.push(toHHMM(m));
    return out;
  }

  function freeSlots(slots, busy, staffId, minutes, stylistIds = []) {
    return slots.filter((hhmm) => {
      const start = toMin(hhmm), end = start + minutes;
      const overlap = (busy || []).filter((b) => toMin(b.start) < end && toMin(b.end) > start);
      const taken = new Set(overlap.filter((b) => b.staff_id != null).map((b) => b.staff_id));
      const unassigned = overlap.filter((b) => b.staff_id == null).length;
      const free = stylistIds.filter((id) => !taken.has(id)).length;
      return staffId != null ? !taken.has(staffId) && free - 1 >= unassigned : free - unassigned >= 1;
    });
  }

  const emptyDraft = () => ({ serviceIds: [], staffId: null, date: '', time: '', tableMode: 'auto', tableNumber: null, note: '' });
  function normalize(d) {
    const base = emptyDraft();
    if (!d || typeof d !== 'object') return base;
    const ids = Array.isArray(d.serviceIds) ? d.serviceIds : Array.isArray(d.service_ids) ? d.service_ids : [];
    const staff = d.staffId !== undefined ? d.staffId : d.staff_id;
    const tableNumber = typeof d.tableNumber === 'string' && d.tableNumber ? d.tableNumber : null;
    return {
      serviceIds: [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))],
      staffId: staff == null || staff === '' ? null : Number(staff),
      date: typeof d.date === 'string' ? d.date : '',
      time: typeof d.time === 'string' ? d.time : '',
      tableMode: d.tableMode === 'manual' && tableNumber ? 'manual' : 'auto',
      tableNumber: d.tableMode === 'manual' ? tableNumber : null,
      note: typeof d.note === 'string' ? d.note : '',
    };
  }
  const draftToStorage = (draft) => JSON.stringify(normalize(draft));
  function draftFromStorage(str) { try { return normalize(JSON.parse(str)); } catch (_) { return emptyDraft(); } }

  return Object.freeze({ slotsFor, freeSlots, draftToStorage, draftFromStorage, emptyDraft, toMin, toHHMM });
});
