// ช่างที่ลูกค้าเลือกได้บนเว็บลูกค้า: ช่าง (role staff) ทุกคนที่ยังทำงาน + เจ้าของร้าน (admin) ไว้ท้ายสุด
// ไม่รวม Manager — เจ้าของร้านกำหนด 8 ธ.ค. 2026 ให้ลูกค้าคนสนิทเลือกทำกับเจ้าของร้านได้
// คืนแค่ id กับชื่อ (ห้ามส่งเบอร์/LINE ของพนักงานออกไปเว็บสาธารณะ)
import { badRequest } from './errors.js';

export async function listStylists(db) {
  const { rows } = await db.query(
    `SELECT s.staff_id, s.staff_name FROM staff s JOIN roles r USING (role_id)
      WHERE s.is_active AND r.role_name IN ('staff', 'admin')
      ORDER BY (r.role_name = 'admin'), s.staff_id`);
  return rows;
}

/** ช่าง/พนักงานที่จะให้รับงานต้องยังทำงานอยู่ (หน้าจอไม่แสดงคนที่ปิดบัญชีแล้ว แต่จออาจเปิดค้างไว้ก่อนปิด) */
export async function assertStaffWorking(db, staffId) {
  const { rows: [s] } = await db.query('SELECT staff_name, is_active FROM staff WHERE staff_id=$1', [staffId]);
  if (!s) throw badRequest('ไม่พบช่างที่เลือก');
  if (!s.is_active) throw badRequest(`${s.staff_name} ปิดใช้งานแล้ว กรุณาเลือกช่างคนอื่น`);
}
