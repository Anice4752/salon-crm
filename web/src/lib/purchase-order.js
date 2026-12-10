// ใบสั่งซื้อ: แปลงสินค้าที่ใกล้หมดเป็นบรรทัด PO และเติมต่อท้ายรายการเดิม (ไม่ทับของที่กรอกไว้)

export function lowStockLine(p) {
  return { product_id: p.product_id, unit_type: p.pack_size > 1 ? 'PACK' : 'BASE', quantity_ordered: 1, unit_cost: p.cost_price || 0 };
}

// เก็บทุกบรรทัดที่มีอยู่ไว้ตามเดิม แล้วเพิ่มเฉพาะสินค้าใกล้หมดที่ยังไม่อยู่ในรายการ
export function addLowStock(items, low) {
  const inList = new Set(items.map((x) => Number(x.product_id)).filter(Boolean));
  return [...items, ...low.filter((p) => !inList.has(Number(p.product_id))).map(lowStockLine)];
}
