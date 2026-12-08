// ช่างที่ลูกค้าเลือกได้บนเว็บลูกค้า: ช่าง (role staff) ทุกคนที่ยังทำงาน + เจ้าของร้าน (admin) ไว้ท้ายสุด
// ไม่รวม Manager — เจ้าของร้านกำหนด 8 ธ.ค. 2026 ให้ลูกค้าคนสนิทเลือกทำกับเจ้าของร้านได้
// คืนแค่ id กับชื่อ (ห้ามส่งเบอร์/LINE ของพนักงานออกไปเว็บสาธารณะ)
export async function listStylists(db) {
  const { rows } = await db.query(
    `SELECT s.staff_id, s.staff_name FROM staff s JOIN roles r USING (role_id)
      WHERE s.is_active AND r.role_name IN ('staff', 'admin')
      ORDER BY (r.role_name = 'admin'), s.staff_id`);
  return rows;
}
