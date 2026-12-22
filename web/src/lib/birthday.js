/** ป้ายนับถอยหลังวันเกิดใน 7 วัน (1–6 วัน): "พรุ่งนี้" / "อีก N วัน"; วันนี้หรือไกลกว่านั้นไม่มีป้าย */
export function birthdaySoonLabel(days) {
  if (days == null || days < 1 || days > 6) return null;
  return days === 1 ? 'พรุ่งนี้' : `อีก ${days} วัน`;
}

/** โปรวันเกิด (ดูจากชื่อโปร) ที่ใช้กับลูกค้าซึ่งไม่ได้เกิดเดือนนี้: ข้อความเตือน — ไม่ห้ามใช้ (เจ้าของร้านเลือก 23 ธ.ค. 2026) */
export function birthdayPromoWarning(promoName, { dob, birthday_month: thisMonth }) {
  if (!/วันเกิด|เดือนเกิด|birthday/i.test(promoName || '') || thisMonth) return null;
  if (!dob) return 'โปรวันเกิด: ยังไม่มีวันเกิดของลูกค้าในระบบ ขอดูบัตรก่อนรับเงิน';
  const month = new Date(`${String(dob).slice(0, 10)}T00:00:00`).toLocaleDateString('th-TH', { month: 'long' });
  return `โปรวันเกิด: ลูกค้าเกิดเดือน${month} ไม่ใช่เดือนนี้ ตรวจอีกครั้งก่อนรับเงิน`;
}
