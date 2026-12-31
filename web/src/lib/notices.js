// แจ้งเตือนการจองที่ลูกค้าทำเองจากเว็บ (GET /notifications) → ข้อความที่พนักงานอ่าน
const HEAD = { BOOKING_NEW: 'จองใหม่', BOOKING_MOVED: 'ลูกค้าเลื่อนนัด', BOOKING_CANCELLED: 'ลูกค้ายกเลิกนัด' };
export const NOTICE_ICON = { BOOKING_NEW: '📅', BOOKING_MOVED: '🔁', BOOKING_CANCELLED: '❌' };

/** "2027-01-02 13:30" → "ส. 2 ม.ค. 13:30" */
const when = (t) => `${new Date(`${t.slice(0, 10)}T00:00:00`).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' })} ${t.slice(11, 16)}`;
const who = (name) => (name ? `ช่าง ${name}` : 'ไม่ระบุช่าง');

export function shopNoticeText({ kind, customer_name, data }) {
  const stylist = 'old_staff_name' in data ? `${who(data.old_staff_name)} → ${who(data.staff_name)}` : who(data.staff_name);
  return {
    title: `${HEAD[kind] || kind}: ${customer_name || 'ลูกค้า'}`,
    detail: [data.old_time ? `${when(data.old_time)} → ${when(data.time)}` : when(data.time), data.services?.join(', '), stylist].filter(Boolean).join(' · '),
    day: data.time.slice(0, 10),
  };
}
