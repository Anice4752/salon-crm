// ตัวช่วยหน้าจอ "แก้ไขสูตร": เทียบสูตรเดิมกับแถวที่ช่างแก้ แล้วตรวจว่ากดบันทึกได้หรือไม่
const r2 = (n) => Math.round(Number(n) * 100) / 100;

/** original: [{product_id, product_name, unit, quantity_used}], rows: [{product_id, product_name, unit, quantity: string}]
 *  คืนเฉพาะสินค้าที่เปลี่ยน: [{product_id, product_name, unit, from, to, delta}] (ลบออก = to 0, เพิ่มใหม่ = from 0) */
export function formulaChanges(original, rows) {
  const out = [];
  const seen = new Set();
  for (const row of rows) {
    seen.add(row.product_id);
    const o = original.find((x) => x.product_id === row.product_id);
    const from = r2(o?.quantity_used || 0);
    const to = r2(row.quantity || 0);
    if (to !== from) out.push({ product_id: row.product_id, product_name: row.product_name ?? o?.product_name, unit: row.unit ?? o?.unit, from, to, delta: r2(to - from) });
  }
  for (const o of original) {
    if (!seen.has(o.product_id)) out.push({ product_id: o.product_id, product_name: o.product_name, unit: o.unit, from: r2(o.quantity_used), to: 0, delta: r2(-o.quantity_used) });
  }
  return out.sort((a, b) => a.product_id - b.product_id);
}

/** ข้อความผิดพลาดที่ต้องแก้ก่อนบันทึก หรือ null ถ้าบันทึกได้ */
export function formulaError(rows) {
  if (!rows.length) return 'เพิ่มสินค้าอย่างน้อย 1 รายการ';
  if (rows.some((r) => !(Number(r.quantity) > 0))) return 'จำนวนต้องมากกว่า 0';
  return null;
}
