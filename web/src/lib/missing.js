/**
 * เหตุผลที่ปุ่มยังกดไม่ได้ — ส่ง [[เงื่อนไข, ข้อความ], ...] คืนข้อความของเงื่อนไขแรกที่ยังไม่ผ่าน หรือ null ถ้าผ่านหมด
 * ใช้คู่กับปุ่มที่ disabled เพื่อบอกผู้ใช้ว่าต้องทำอะไรก่อน (บนมือถือ ปุ่มที่กดแล้วเงียบดูเหมือนเสีย)
 */
export function firstMissing(checks) {
  for (const [ok, msg] of checks) {
    if (typeof ok === 'string' ? !ok.trim() : !ok) return msg;
  }
  return null;
}
