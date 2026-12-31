/* ข้อความในหน้าบัญชีที่คิดจากข้อมูล — ไม่แตะ DOM ใช้ได้ทั้งเบราว์เซอร์และเทสต์
 *  noticeText(n)        แจ้งเตือนจากร้าน (GET /api/me/notifications) => { title, lines }
 *  expiryText(d, now)   แพ็กเกจใกล้หมดอายุ (ไม่เกิน 30 วัน) => "เหลืออีก X วัน" หรือ ''
 *  visitCount(history)  จำนวนครั้งที่มาร้าน (หลายบริการในครั้งเดียว = 1)
 *  serviceName(h)       ชื่อบริการที่ลูกค้ารู้จัก ไม่ใช่ชื่อสูตรภายในร้าน
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MY88Notices = api;
})(typeof window !== 'undefined' ? window : globalThis, () => {
  const TITLE = { BOOKING_CONFIRMED: 'ร้านยืนยันนัดของคุณแล้ว', BOOKING_CHANGED: 'ร้านเปลี่ยนแปลงนัดของคุณ', BOOKING_CANCELLED: 'ร้านยกเลิกนัดของคุณ' };
  const day = (ymd) => new Date(ymd + 'T12:00:00Z').toLocaleDateString('th-TH', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
  const when = (t) => `${day(t.slice(0, 10))} เวลา ${t.slice(11, 16)} น.`;
  const who = (name) => name || 'ไม่ระบุช่าง';

  function noticeText({ kind, data }) {
    return {
      title: TITLE[kind] || 'มีการเปลี่ยนแปลงนัดของคุณ',
      lines: [
        data.old_time ? `${when(data.old_time)} เปลี่ยนเป็น ${when(data.time)}` : when(data.time),
        (data.services || []).join(' · '),
        'ช่าง: ' + ('old_staff_name' in data ? `${who(data.old_staff_name)} เปลี่ยนเป็น ${who(data.staff_name)}` : who(data.staff_name)),
      ].filter(Boolean),
    };
  }

  const bangkokDay = (d) => Date.parse(new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }) + 'T00:00:00Z') / 86400000;
  function expiryText(expiredAt, now = new Date()) {
    if (new Date(expiredAt) < now) return '';
    const left = bangkokDay(expiredAt) - bangkokDay(now);
    return left > 30 ? '' : left <= 0 ? 'หมดอายุวันนี้' : `เหลืออีก ${left} วัน`;
  }
  const visitCount = (history) => new Set((history || []).map((h) => (h.session_id != null ? 's' + h.session_id : 'h' + h.history_id))).size;
  const serviceName = (h) => h.service_name || 'บริการทำผม';

  return Object.freeze({ noticeText, expiryText, visitCount, serviceName });
});
