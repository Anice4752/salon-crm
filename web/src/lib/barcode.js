// ตั้งเลขบาร์โค้ดเอง: ตรวจจำนวนหลัก/หลักตรวจสอบ สร้างเลขใหม่ และวาดแท่ง
// มาตรฐาน GS1: 13 หลัก (EAN) · 8 หลัก (ของชิ้นเล็ก) · 12 หลัก (UPC อเมริกา) · 14 หลัก (ลัง) — หลักสุดท้ายคำนวณจากหลักอื่น
// เลขที่ขึ้นต้นด้วย 20–29 สงวนไว้ให้ร้านใช้ภายใน จึงไม่ชนกับของโรงงานไหน

const LENGTHS = [8, 12, 13, 14];
const NAMES = { 8: '8 หลัก', 12: '12 หลัก', 13: '13 หลัก', 14: '14 หลัก' };

/** หลักตรวจสอบของเลข (ไม่รวมหลักสุดท้าย): ถ่วง 3,1,3,1… นับจากขวา */
export function checkDigit(body) {
  const sum = [...body].reverse().reduce((s, d, i) => s + Number(d) * (i % 2 ? 1 : 3), 0);
  return String((10 - (sum % 10)) % 10);
}
const valid = (code) => /^\d+$/.test(code) && LENGTHS.includes(code.length) && checkDigit(code.slice(0, -1)) === code.at(-1);

/** UPC 12 หลัก = EAN 13 หลักที่เติม 0 ข้างหน้า */
export const canonical = (code) => { const c = String(code ?? '').trim(); return /^\d{12}$/.test(c) ? `0${c}` : c; };

/** คำแนะนำใต้ช่องบาร์โค้ด: level none | ok | warn (บันทึกได้ถ้ายืนยัน) | error (บันทึกไม่ได้) · fix = เลขที่น่าจะถูก */
export function barcodeAdvice(value, products = [], ownId = null) {
  const code = String(value ?? '').trim();
  if (!code) return { level: 'none', text: 'ของที่มีบาร์โค้ดติดมาให้ใช้เลขนั้น · ของที่ไม่มีให้กด “สร้างเลขให้”' };
  if (/^MY88-/i.test(code)) return { level: 'error', text: 'เลข MY88- เป็น QR ของร้านซึ่งใช้ได้อยู่แล้ว ไม่ต้องใส่ในช่องนี้' };
  if (/:\/\/|^www\./i.test(code)) return { level: 'error', text: 'นี่คือลิงก์เว็บ ไม่ใช่เลขสินค้า ให้ใช้เลขใต้บาร์โค้ดแบบแท่ง' };
  if (!/^[\x21-\x7e]+$/.test(code)) return { level: 'error', text: 'ใช้ได้เฉพาะตัวเลขกับตัวอักษรอังกฤษ ห้ามเว้นวรรคและห้ามใช้ภาษาไทย' };
  const used = products.find((p) => p.barcode && p.product_id !== ownId && canonical(p.barcode) === canonical(code));
  if (used) return { level: 'error', text: `เลขนี้ใช้กับสินค้า “${used.product_name}” อยู่แล้ว` };
  if (!/^\d+$/.test(code)) return { level: 'ok', text: 'เลขแบบมีตัวอักษรใช้สแกนได้ แต่ระบบตรวจให้ไม่ได้ว่าพิมพ์ถูก ดูให้ตรงกับบนกล่อง' };
  const n = code.length;
  if (valid(code)) return { level: 'ok', text: `ครบ ${NAMES[n]} และหลักสุดท้ายถูกต้อง` };
  if (n === 12) { const c = checkDigit(code); return { level: 'warn', text: `มี 12 หลัก ขาดหลักสุดท้าย ควรเป็น ${c}`, fix: code + c }; }
  if (LENGTHS.includes(n)) {
    const c = checkDigit(code.slice(0, -1));
    return { level: 'warn', text: `หลักสุดท้ายไม่ตรง ควรเป็น ${c} — อาจพิมพ์ผิดสักหลัก ดูเลขบนกล่องอีกครั้ง`, fix: code.slice(0, -1) + c };
  }
  return { level: 'warn', text: `มี ${n} หลัก ${n < 13 ? `ขาดอีก ${13 - n} หลัก` : `เกินมา ${n - 13} หลัก`} (บาร์โค้ดทั่วไปมี 13 หลัก)` };
}

/** เลขใหม่ของร้าน: 20 + ลำดับ 10 หลัก + หลักตรวจสอบ ต่อจากเลขมากสุดที่ร้านเคยใช้ */
export function newShopBarcode(products) {
  const last = products.reduce((m, p) => (/^20\d{11}$/.test(p.barcode || '') ? Math.max(m, Number(p.barcode.slice(2, 12))) : m), 0);
  const body = `20${String(last + 1).padStart(10, '0')}`;
  return body + checkDigit(body);
}

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const SIDES = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
/** แท่งดำ/ขาวของ EAN-13 เป็นสตริง 95 ตัว (1 = ดำ) · null ถ้าเลขพิมพ์เป็นแท่งแบบนี้ไม่ได้ */
export function ean13Bits(value) {
  const code = canonical(value);
  if (code.length !== 13 || !valid(code)) return null;
  const flip = (s) => [...s].map((x) => (x === '1' ? '0' : '1')).join('');
  const left = [...code.slice(1, 7)].map((d, i) => (SIDES[code[0]][i] === 'L' ? L[d] : [...flip(L[d])].reverse().join(''))).join('');
  return `101${left}01010${[...code.slice(7)].map((d) => flip(L[d])).join('')}101`;
}
