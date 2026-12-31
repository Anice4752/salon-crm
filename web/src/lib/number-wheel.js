/** ล้อเมาส์ตอนช่องตัวเลขถูกเลือกอยู่ = เลื่อนหน้า ไม่ใช่เปลี่ยนราคา/จำนวนโดยไม่รู้ตัว (เลิกเลือกช่องก่อนเบราว์เซอร์จะขยับตัวเลข) */
export function guardNumberWheel(doc) {
  doc.addEventListener('wheel', (e) => {
    const el = doc.activeElement;
    if (el && el === e.target && el.type === 'number') el.blur();
  }, { passive: true, capture: true });
}
