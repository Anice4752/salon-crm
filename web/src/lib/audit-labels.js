// ชื่อไทยของการกระทำใน Audit Log — รหัสที่ยังไม่มีชื่อแสดงเป็นรหัสตามเดิม
const LABEL = {
  LOGIN: 'เข้าสู่ระบบ', ACCOUNT_LOCKED: 'บัญชีถูกล็อก', OPEN_SESSION: 'เปิดโต๊ะ', AUTO_NO_SHOW: 'ระบบปิดนัดเอง (ลูกค้าไม่มา)', NO_SHOW_CORRECTED: 'แก้เป็นลูกค้ามาจริง', MARK_NO_SHOW: 'ลูกค้าไม่มาตามนัด', RESCHEDULE_APPOINTMENT: 'เลื่อนนัด', CANCEL_SESSION: 'ยกเลิก Session', REVERSE_LINE: 'ยกเลิกรายการในบิล', EDIT_FORMULA: 'แก้สูตร',
  CONFIRM_PAYMENT: 'รับเงิน', VOID_ORDER: 'ถอยบิล', CORRECT_ORDER: 'แก้ไขบิล', SELL_VOUCHER: 'ขายแพ็กเกจ', VOID_PACKAGE_SALE: 'ยกเลิกแพ็กเกจจากการถอยบิล',
  CREATE_VOUCHER: 'สร้างแพ็กเกจ', UPDATE_VOUCHER: 'แก้แพ็กเกจ', DELETE_VOUCHER: 'ลบแพ็กเกจ', STOP_VOUCHER: 'หยุดขายแพ็กเกจ', RESUME_VOUCHER: 'กลับมาขายแพ็กเกจ',
  ADJUST_STOCK: 'ปรับ/รับสต๊อก', CREATE_PO: 'สร้างใบสั่งซื้อ', RECEIVE_PO: 'รับของตามใบสั่งซื้อ', CANCEL_PO: 'ยกเลิกใบสั่งซื้อ', CLOSE_PO: 'ปิดใบสั่งซื้อที่รับไม่ครบ', RECEIVE_GOODS: 'สแกนรับของเข้าร้าน', BIND_BARCODE: 'ผูกบาร์โค้ดกับสินค้า',
  CREATE_PRODUCT: 'เพิ่มสินค้า', UPDATE_PRODUCT: 'แก้สินค้า', CREATE_PRESET: 'สร้าง Preset', UPDATE_PRESET: 'แก้ Preset', CREATE_SERVICE: 'เพิ่มบริการ', UPDATE_SERVICE: 'แก้บริการ',
  CREATE_PROMOTION: 'สร้างโปรโมชัน', UPDATE_PROMOTION: 'แก้โปรโมชัน', CREATE_STAFF: 'เพิ่มพนักงาน', UPDATE_STAFF: 'แก้พนักงาน', CREATE_CUSTOMER: 'เพิ่มลูกค้า', UPDATE_CUSTOMER: 'แก้ข้อมูลลูกค้า',
  RESET_CUSTOMER_PASSWORD: 'ตั้งรหัสผ่านลูกค้า', NORMALIZE_ALLERGIES: 'จัดรูปแบบประวัติแพ้',
};
export const actionLabel = (a) => LABEL[a] || a;
