const idSet = (ids) => new Set([ids].flat().filter((x) => x != null));

/** เรียง Preset ให้ตัวที่ตรงกับบริการที่ลูกค้าจอง (รหัสเดียวหรือหลายรหัส) ขึ้นก่อน ลำดับอื่นคงเดิม และติดธง matchesBooking ไว้ไฮไลต์
 *  ไม่ได้เลือก Preset ให้อัตโนมัติ ช่างยังต้องกดยืนยันเอง */
export function orderPresetsForBooking(presets, bookedServiceIds) {
  const booked = idSet(bookedServiceIds);
  const list = (presets || []).map((p) => ({ ...p, matchesBooking: booked.has(p.service_id) }));
  return [...list.filter((p) => p.matchesBooking), ...list.filter((p) => !p.matchesBooking)];
}

/** ซ่อน Preset ของบริการที่เลิกทำแล้ว — เว้นแต่ลูกค้าคนนี้จองไว้หรือมีแพ็กเกจของบริการนั้น (keepIds) */
export function visiblePresets(presets, keepIds) {
  const keep = idSet(keepIds);
  return (presets || []).filter((p) => p.service_active !== false || keep.has(p.service_id));
}
