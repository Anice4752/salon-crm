// หน้าสต๊อก "รับเข้า/ปรับ": แปลงจำนวนที่กรอกเป็นหน่วยย่อย (ml/g) ที่ส่งให้ server
// นับเป็นขวด/แพ็กได้ทุกประเภท (รับเข้า, ทิ้งของเสีย, ปรับยอด) — ปรับยอดใส่ค่าติดลบได้ เครื่องหมายคงเดิม
export function adjustAmount(product, { quantity, packs }) {
  const size = Number(product.pack_size);
  const usePack = Boolean(packs) && size > 1;
  const base = Number(quantity || 0) * (usePack ? size : 1);
  return { usePack, base };
}
