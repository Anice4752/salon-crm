// ฟอร์ม Voucher (หน้า ผู้ดูแลระบบ › 🎁 Voucher)
// B "มูลค่ารวม" = ราคา + เครดิตสินค้า คิดให้อัตโนมัติทุกครั้งที่ราคาหรือเครดิตสินค้าเปลี่ยน
// จนกว่าผู้ใช้จะพิมพ์มูลค่ารวมเอง (กด "คิดใหม่" เพื่อกลับไปคิดอัตโนมัติ)
export const EMPTY_VOUCHER = { voucher_name: '', price: '', opt_a_credit: '', opt_b_product_credit: '', opt_b_total_value: '', opt_c_treatments: '0', validity_years: '1' };

const round2 = (n) => Math.round(n * 100) / 100;
/** ราคา + เครดิตสินค้า (ช่องใดว่าง → '') */
const sumTotal = (f) => (f.price === '' || f.opt_b_product_credit === '' ? '' : String(round2(Number(f.price) + Number(f.opt_b_product_credit))));

/** ฟอร์มเริ่มต้น: ไม่ส่ง v = เพิ่มใหม่, ส่ง v = แก้ไข Voucher เดิม */
export function initVoucherForm(v) {
  if (!v) return { ...EMPTY_VOUCHER, autoTotal: true };
  const f = Object.fromEntries(Object.keys(EMPTY_VOUCHER).map((k) => [k, k === 'voucher_name' ? v[k] : String(Number(v[k]))]));
  // Voucher เดิมที่มูลค่ารวมตรงสูตร → คิดต่ออัตโนมัติ; ที่ร้านตั้งเองไว้ → คงค่าเดิมไว้
  return { ...f, autoTotal: f.opt_b_total_value === sumTotal(f) };
}

/** เปลี่ยนค่าช่อง k เป็น val แล้วคืนฟอร์มใหม่ */
export function updateVoucherForm(cur, k, val) {
  const next = { ...cur, [k]: val };
  if (k === 'opt_b_total_value') next.autoTotal = false;
  else if (next.autoTotal) next.opt_b_total_value = sumTotal(next);
  return next;
}

/** ปุ่ม "คิดใหม่": กลับไปคิดมูลค่ารวมอัตโนมัติ */
export const recalcVoucherTotal = (cur) => ({ ...cur, autoTotal: true, opt_b_total_value: sumTotal(cur) });
