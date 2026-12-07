/** ป้ายนับถอยหลังวันเกิดใน 7 วัน (1–6 วัน): "พรุ่งนี้" / "อีก N วัน"; วันนี้หรือไกลกว่านั้นไม่มีป้าย */
export function birthdaySoonLabel(days) {
  if (days == null || days < 1 || days > 6) return null;
  return days === 1 ? 'พรุ่งนี้' : `อีก ${days} วัน`;
}
