import { z } from 'zod';
import th from 'zod/v4/locales/th.js';
import { badRequest } from './errors.js';

// ข้อความ error ภาษาไทยทั้งระบบ: กรณีที่พบบ่อยเขียนเองให้อ่านง่าย ที่เหลือใช้ locale ไทยของ zod
z.config({
  ...th(),
  customError: (iss) => {
    if (iss.code === 'invalid_type' && iss.input === undefined) return 'กรุณากรอกข้อมูล';
    if (iss.code === 'too_small' && iss.origin === 'string') return iss.minimum <= 1 ? 'กรุณากรอกข้อมูล' : `ต้องมีอย่างน้อย ${iss.minimum} ตัวอักษร`;
    if (iss.code === 'too_big' && iss.origin === 'string') return `ยาวได้ไม่เกิน ${iss.maximum} ตัวอักษร`;
    if (iss.code === 'invalid_type' && iss.expected === 'number') return 'ต้องเป็นตัวเลข';
    return undefined;
  },
});

// ชื่อฟิลด์ภาษาไทยสำหรับข้อความ error ที่ผู้ใช้เห็น
const LABEL = {
  customer_name: 'ชื่อลูกค้า', phone: 'เบอร์โทร', password: 'รหัสผ่าน', newPassword: 'รหัสผ่านใหม่', oldPassword: 'รหัสผ่านเดิม',
  username: 'ชื่อผู้ใช้', dob: 'วันเกิด', address: 'ที่อยู่', allergies: 'ประวัติแพ้', notes: 'บันทึก', pdpa_consent: 'ความยินยอม PDPA',
  service_id: 'บริการ', staff_id: 'ช่าง', customer_id: 'ลูกค้า', appointment_time: 'เวลานัด', table_number: 'โต๊ะ',
  staff_name: 'ชื่อพนักงาน', role: 'ตำแหน่ง', product_name: 'ชื่อสินค้า', service_name: 'ชื่อบริการ', category_name: 'ชื่อหมวด',
  price: 'ราคา', quantity: 'จำนวน', reason: 'เหตุผล', from: 'วันที่เริ่ม', to: 'วันที่สิ้นสุด', status: 'สถานะ',
  voucher_name: 'ชื่อ Voucher', opt_a_credit: 'เครดิตบริการ (A)', opt_b_product_credit: 'เครดิตสินค้า (B)', opt_b_total_value: 'มูลค่ารวม (B)',
  opt_c_treatments: 'จำนวนครั้ง (C)', validity_years: 'อายุ (ปี)',
};
const label = (path) => path.map((p) => LABEL[p] ?? p).join(' › ');

export const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw badRequest('ข้อมูลไม่ถูกต้อง', r.error.issues.map((i) => ({ path: label(i.path), message: i.message })));
  }
  return r.data;
};
