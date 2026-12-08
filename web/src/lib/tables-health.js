// ข้อความแสดงผลสำหรับโต๊ะและข้อมูลสุขภาพ (spec 2026-12-08 redesign ส่วนที่ 3–4)

/** ป้ายโต๊ะของนัด: 'โต๊ะ <ชื่อที่แสดง|เลขโต๊ะ>' หรือ null ถ้ายังไม่จัดโต๊ะ */
export const tableText = (a) => (a?.table_number ? `โต๊ะ ${a.table_display_name || a.table_number}` : null);

/** หมวดบริการที่โต๊ะรับ — ไม่ได้ตั้ง (null/[]) = รับทุกบริการ */
export function categoryText(ids, cats = []) {
  if (!ids || !ids.length) return 'รับทุกบริการ';
  return cats.filter((c) => ids.includes(c.category_id)).map((c) => c.category_name).join(', ') || 'รับทุกบริการ';
}

export const healthSourceText = (source) => (source === 'register' ? 'ตอนสมัคร' : 'แก้ไขเอง');

const yesNo = (v, details) => (v === 'yes' ? `แพ้${details && details.trim() ? ` — ${details.trim()}` : ''}` : 'ไม่แพ้');

/** คำตอบแบบสอบถามสุขภาพ → [[คำถาม, คำตอบ]] เฉพาะข้อที่ลูกค้าตอบ */
export function healthAnswerRows(h) {
  if (!h) return [];
  const rows = [];
  if (h.chemical_allergy) rows.push(['แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี)', yesNo(h.chemical_allergy, h.chemical_details)]);
  if (h.product_allergy) rows.push(['แพ้ผลิตภัณฑ์', yesNo(h.product_allergy, h.product_details)]);
  if (h.service_allergies?.length) rows.push(['แพ้จากบริการ', h.service_allergies.join(', ')]);
  if (h.conditions && h.conditions.trim()) rows.push(['โรคประจำตัว/ข้อควรระวัง', h.conditions.trim()]);
  return rows;
}

/** เริ่มบริการจากนัด: ค่าเริ่มต้น = โต๊ะที่ลูกค้าจองไว้ (ถ้ายังว่าง) ไม่งั้นโต๊ะว่างตัวแรก */
export function startTableChoice(appointment, free) {
  const booked = appointment?.table_number;
  return {
    defaultValue: free.some((t) => t.table_number === booked) ? booked : free[0]?.table_number,
    options: free.map((t) => ({ value: t.table_number, label: t.display_name ? `โต๊ะ ${t.table_number} — ${t.display_name}` : `โต๊ะ ${t.table_number}` })),
  };
}
