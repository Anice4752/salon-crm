// ฟอร์มในกล่อง: เก็บค่าตอนเปิดไว้เทียบ เพื่อรู้ว่ามีข้อมูลที่ยังไม่บันทึก (ถามก่อนปิดกล่อง ไม่ให้ข้อมูลหายเพราะกดพลาด)

/** มีการเปลี่ยนจากตอนเปิดกล่องไหม (พิมพ์แล้วลบกลับเหมือนเดิม = ไม่เปลี่ยน) */
export function formDirty(base, f) {
  if (f == null || base == null) return false;
  return JSON.stringify(f) !== JSON.stringify(base);
}

/** state ถัดไปของ { f, base }: เปิดกล่อง (null → ค่า) = ตั้งค่าตั้งต้น, แก้ = คงค่าตั้งต้น, ปิด (→ null) = ล้าง */
export function nextDraft(s, next) {
  const f = typeof next === 'function' ? next(s.f) : next;
  if (f == null) return { f: null, base: null };
  return { f, base: s.f == null ? f : s.base };
}
