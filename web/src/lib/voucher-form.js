// ฟอร์มแพ็กเกจบริการ (หน้า ผู้ดูแลระบบ › 🎁 Voucher): ชื่อ, บริการ, จำนวนครั้ง, ราคา, อายุ (เดือน), คำอธิบาย
// Voucher แบบเก่า (ไม่มีบริการ) แก้ไขได้ = ต้องเลือกบริการ ⇒ กลายเป็นแพ็กเกจ
export const EMPTY_VOUCHER = { voucher_name: '', service_id: '', uses: '6', price: '', validity_months: '6', description: '' };

const text = (v, fallback = '') => (v == null || v === '' ? fallback : String(Number(v)));

/** ฟอร์มเริ่มต้น: ไม่ส่ง v = เพิ่มใหม่, ส่ง v = แก้ไข */
export function initVoucherForm(v) {
  if (!v) return { ...EMPTY_VOUCHER };
  return {
    voucher_name: v.voucher_name,
    service_id: text(v.service_id),
    uses: text(v.uses, EMPTY_VOUCHER.uses),
    price: text(v.price),
    validity_months: text(v.validity_months, EMPTY_VOUCHER.validity_months),
    description: v.description || '',
  };
}

/** ข้อมูลที่ส่งไป server (ช่องว่าง → undefined ให้ server แจ้งว่าขาดอะไร) */
export function toVoucherBody(f) {
  const num = (k) => (f[k] === '' ? undefined : Number(f[k]));
  return {
    voucher_name: f.voucher_name,
    service_id: num('service_id'),
    uses: num('uses'),
    price: num('price'),
    validity_months: num('validity_months'),
    description: f.description.trim(),
  };
}
