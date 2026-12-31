/**
 * ช่างที่เลือกให้ตั้งแต่แรก (ค่าของ <select>): ช่างของนัด/โต๊ะ → ช่างที่ล็อกอินบนมือถือตัวเอง
 * เครื่องหน้าร้านล็อกอินเป็นผู้ดูแล/ผู้จัดการ: เว้นว่างให้เลือก ไม่งั้นงานและค่าคอมไปลงชื่อเจ้าของเครื่อง
 * list = พนักงานที่ยังทำงานอยู่ (ถ้าส่งมา ช่างที่ออกแล้วจะไม่ถูกเลือกให้)
 */
export function defaultStylist(user, assigned = null, list = null) {
  if (assigned != null) return !list || list.some((s) => s.staff_id === assigned) ? String(assigned) : '';
  return user?.role === 'staff' ? String(user.sub) : '';
}
