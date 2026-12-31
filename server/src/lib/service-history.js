/** แถวประวัติ (h = service_history) ของรายการที่ถูกเอาออกจากบิลแล้ว ไม่ใช่งานที่ทำจริง (reverseServiceLine ต่อท้าย [ยกเลิก: เหตุผล]) */
export const NOT_CANCELLED_SQL = `NOT (h.order_detail_id IS NULL AND COALESCE(h.formula_notes, '') LIKE '% [ยกเลิก: %')`;
