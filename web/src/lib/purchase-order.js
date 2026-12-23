// ใบสั่งซื้อ: แปลงสินค้าที่ใกล้หมดเป็นบรรทัด PO และเติมต่อท้ายรายการเดิม (ไม่ทับของที่กรอกไว้)

export function lowStockLine(p) {
  return { product_id: p.product_id, unit_type: p.pack_size > 1 ? 'PACK' : 'BASE', quantity_ordered: 1, unit_cost: p.cost_price || 0 };
}

// เก็บทุกบรรทัดที่มีอยู่ไว้ตามเดิม แล้วเพิ่มเฉพาะสินค้าใกล้หมดที่ยังไม่อยู่ในรายการ
export function addLowStock(items, low) {
  const inList = new Set(items.map((x) => Number(x.product_id)).filter(Boolean));
  return [...items, ...low.filter((p) => !inList.has(Number(p.product_id))).map(lowStockLine)];
}

/** ราคาทุนต่อหน่วยที่สั่ง: cost_price เป็นราคาต่อแพ็ก → สั่งเป็นหน่วยย่อยหารด้วยจำนวนต่อแพ็ก */
export function defaultCost(p, unitType) {
  const cost = Number(p?.cost_price || 0);
  if (unitType === 'PACK' || !(Number(p?.pack_size) > 1)) return cost;
  return Math.round((cost / Number(p.pack_size)) * 100) / 100;
}

/** เลือกสินค้าในบรรทัด: เติมหน่วยและราคาทุนเหมือนปุ่ม ⚡ (คงจำนวนที่กรอกไว้) */
export function lineForProduct(line, p) {
  if (!p) return { ...line, product_id: '' };
  return { ...lowStockLine(p), product_id: String(p.product_id), quantity_ordered: line.quantity_ordered };
}

/** เปลี่ยนหน่วย: ปรับราคาตาม เฉพาะเมื่อยังเป็นราคาที่ระบบเติมให้ (ราคาที่พิมพ์เองไม่ถูกทับ) */
export function changeUnit(line, unitType, p) {
  const untouched = p && Number(line.unit_cost) === defaultCost(p, line.unit_type);
  return { ...line, unit_type: unitType, unit_cost: untouched ? defaultCost(p, unitType) : line.unit_cost };
}

/** ลำดับ (เริ่มที่ 1) ของบรรทัดที่เลือกสินค้าแล้วแต่ราคาเป็น 0 */
export const zeroCostLines = (items) => items.flatMap((x, i) => (x.product_id && !(Number(x.unit_cost) > 0) ? [i + 1] : []));

/** ของบรรทัดนี้มาแล้วเท่าไร ในหน่วยที่สั่ง (quantity_received เก็บเป็นหน่วยย่อย) */
export function receivedText(line) {
  const size = line.unit_type === 'PACK' ? Number(line.pack_size) || 1 : 1;
  return `รับแล้ว ${Math.round((Number(line.quantity_received) / size) * 100) / 100}/${line.quantity_ordered}`;
}
