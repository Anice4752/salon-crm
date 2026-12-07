// ลูกค้ามักพิมพ์ "ไม่มี" ในช่องแพ้สาร ซึ่งทำให้ระบบขึ้นแถบเตือนแพ้สารผิดๆ
// คำตอบที่แปลว่า "ไม่แพ้" ทั้งช่อง ให้เก็บเป็น NULL (ถ้ามีข้อความอื่นปนอยู่ เก็บตามเดิม)
const NO_ALLERGY = new Set([
  '-', 'ไม่มี', 'ไม่แพ้', 'ไม่มีแพ้', 'ไม่มีแพ้อะไร', 'ไม่แพ้อะไร', 'ไม่มีประวัติแพ้',
  'none', 'no', 'n/a', 'na', 'nil',
]);

/** คืนข้อความแพ้สารที่ตัดช่องว่างแล้ว หรือ null ถ้าว่าง/เป็นคำตอบว่าไม่แพ้ */
export function normalizeAllergies(text) {
  if (text == null) return null;
  const trimmed = String(text).trim();
  if (!trimmed) return null;
  return NO_ALLERGY.has(trimmed.replace(/\s+/g, ' ').toLowerCase()) ? null : trimmed;
}
