/** เรียง Preset ให้ตัวที่ตรงกับบริการที่ลูกค้าจองขึ้นก่อน (ลำดับอื่นคงเดิม) และติดธง matchesBooking ไว้ไฮไลต์
 *  ไม่ได้เลือก Preset ให้อัตโนมัติ ช่างยังต้องกดยืนยันเอง */
export function orderPresetsForBooking(presets, bookedServiceId) {
  const list = (presets || []).map((p) => ({ ...p, matchesBooking: bookedServiceId != null && p.service_id === bookedServiceId }));
  return [...list.filter((p) => p.matchesBooking), ...list.filter((p) => !p.matchesBooking)];
}
