// ตัวช่วยการเข้าถึง (accessibility): คำนวณความต่างสี และชื่อแท็บของแต่ละหน้า

const lin = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

/** อัตราส่วนความต่างสีตาม WCAG ([r,g,b] 0–255) — ตัวหนังสือต้อง ≥ 4.5, ขอบช่องกรอก/ไอคอน ≥ 3 */
export function contrastRatio(a, b) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const SHOP = 'MY88 SALON';
// เรียงจากเจาะจงไปกว้าง: ตัวแรกที่ขึ้นต้นตรงกันชนะ
const TITLES = [
  ['/customers/', 'โปรไฟล์ลูกค้า'], ['/customers', 'ลูกค้า'], ['/sessions/', 'Session บริการ'], ['/receipt/', 'ใบเสร็จ'],
  ['/tables', 'สถานะโต๊ะ'], ['/appointments', 'คิวนัดหมาย'], ['/receive', 'รับของเข้าร้าน'], ['/stock-qr', 'พิมพ์ QR สินค้า'], ['/stock', 'สต๊อกสินค้า'], ['/orders', 'บิลวันนี้'],
  ['/my-work', 'ยอดงานของฉัน'], ['/alerts', 'แจ้งเตือน'], ['/dashboard', 'Dashboard'], ['/reports', 'รายงาน'],
  ['/inventory-logs', 'Log การเบิก'], ['/promotions', 'โปรโมชัน'], ['/purchase-orders', 'ใบสั่งซื้อ (PO)'],
  ['/admin/products', 'สินค้า & Threshold'], ['/admin/presets', 'Preset สูตรบริการ'], ['/admin/services', 'บริการ & ราคา'], ['/admin/vouchers', 'Voucher (แพ็กเกจบริการ)'],
  ['/admin/staff', 'พนักงาน & สิทธิ์'], ['/admin/tables', 'โต๊ะบริการ'], ['/admin/audit', 'Audit Log'], ['/admin/qr', 'QR ลงทะเบียน'],
  ['/login', 'เข้าสู่ระบบพนักงาน'], ['/register', 'ลงทะเบียนลูกค้า'], ['/c/login', 'เข้าสู่ระบบลูกค้า'],
];

/** ชื่อแท็บเบราว์เซอร์ของหน้า เช่น "สถานะโต๊ะ · MY88 SALON" (หน้าลูกค้า /c = "บัญชีของฉัน") */
export function pageTitle(pathname) {
  if (pathname === '/c' || pathname === '/c/') return `บัญชีของฉัน · ${SHOP}`;
  const hit = TITLES.find(([p]) => (p.endsWith('/') ? pathname.startsWith(p) : pathname === p || pathname.startsWith(`${p}/`)));
  return hit ? `${hit[1]} · ${SHOP}` : SHOP;
}
