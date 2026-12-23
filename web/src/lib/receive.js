// สแกนรับของเข้าร้าน: กติกาการอ่านเลขและการนับ (ไม่มีหน้าจอ ไม่เรียก API)
// counts = [{ product_id, unit: 'PACK' | 'BASE', qty }] — qty เป็นค่าตามที่กรอก อาจเป็นช่องว่างระหว่างพิมพ์

const SHOP_CODE = /^MY88-0*(\d+)$/i;
const round2 = (n) => Math.round(n * 100) / 100;

/** เนื้อใน QR ของร้าน เช่น MY88-0012 */
export const shopCode = (productId) => `MY88-${String(productId).padStart(4, '0')}`;

/** UPC 12 หลักกับ EAN 13 หลักที่ขึ้นต้นด้วย 0 คือเลขเดียวกัน (เครื่องอ่านแต่ละตัวให้มาไม่เหมือนกัน) */
const canon = (code) => (/^\d{12}$/.test(code) ? `0${code}` : code);

export function findByCode(products, raw) {
  const code = String(raw ?? '').trim();
  if (!code) return undefined;
  const shop = SHOP_CODE.exec(code);
  if (shop) return products.find((p) => p.product_id === Number(shop[1]));
  return products.find((p) => p.barcode && canon(p.barcode.trim()) === canon(code));
}

/** เลขที่ระบบไม่รู้จัก: ถ้าผูกกับสินค้าไม่ได้ บอกว่าต้องทำอย่างไร (null = ผูกได้) */
export function codeProblem(raw) {
  const code = String(raw ?? '').trim();
  if (/^MY88-/i.test(code)) return 'QR ของร้านใบนี้ไม่ตรงกับสินค้าไหน อาจถูกลบไปแล้ว ให้ค้นหาด้วยชื่อแทน';
  if (/:\/\/|^www\./i.test(code) || code.length > 50) return 'QR นี้เป็นลิงก์หรือข้อความ ไม่ใช่เลขสินค้า ให้สแกนบาร์โค้ดแบบแท่งบนกล่องหรือขวดแทน';
  return null;
}

/** 1 หน่วยที่นับเท่ากับกี่หน่วยย่อย */
export const unitSize = (p, unit) => (unit === 'PACK' && Number(p?.pack_size) > 1 ? Number(p.pack_size) : 1);
/** ของเหลว/ผงนับเป็นขวด ที่เหลือนับเป็นชิ้น */
export const defaultUnit = (p) => (['ml', 'g'].includes(p?.unit) && Number(p.pack_size) > 1 ? 'PACK' : 'BASE');

/** จำนวนหน่วยย่อยเป็นคำที่คนนับ: ของเหลวเป็นขวด (เมื่อลงตัวไม่เกินทศนิยม 2 ตำแหน่ง) ที่เหลือเป็นหน่วยย่อย */
export function counted(p, quantity, unit = p?.unit) {
  const size = p ? unitSize(p, defaultUnit(p)) : 1;
  const n = round2(quantity / size);
  const packs = size > 1 && Math.abs(n * size - quantity) < 0.005;
  return `${(packs ? n : quantity).toLocaleString('th-TH', { maximumFractionDigits: 2 })} ${packs ? p.pack_unit || 'แพ็ก' : unit || ''}`.trim();
}

/** สแกน 1 ครั้ง = เพิ่ม 1 ในแถวเดิม หรือขึ้นแถวใหม่บนสุด */
export function addOne(counts, p) {
  if (!counts.some((c) => c.product_id === p.product_id)) return [{ product_id: p.product_id, unit: defaultUnit(p), qty: 1 }, ...counts];
  return counts.map((c) => (c.product_id === p.product_id ? { ...c, qty: round2((Number(c.qty) || 0) + 1) } : c));
}
const change = (counts, id, patch) => counts.map((c) => (c.product_id === id ? { ...c, ...patch } : c));
export const setQty = (counts, id, qty) => change(counts, id, { qty });
export const setUnit = (counts, id, unit) => change(counts, id, { unit });

/** รายการที่ส่งให้เซิร์ฟเวอร์ เป็นหน่วยย่อย */
export function toItems(counts, products) {
  return counts.map((c) => ({ product_id: c.product_id, quantity: round2((Number(c.qty) || 0) * unitSize(products.find((p) => p.product_id === c.product_id), c.unit)) }))
    .filter((i) => i.quantity > 0);
}

/** เทียบของที่นับกับใบสั่งซื้อ (order = null: ไม่มีใบ ทุกอย่างคือรับเข้าตามที่นับ) */
export function review(order, counts, products) {
  const out = { full: [], short: [], over: [], extra: [] };
  const items = toItems(counts, products);
  const lines = order?.items ?? [];
  for (const l of lines) {
    const counted = items.find((i) => i.product_id === l.product_id)?.quantity ?? 0;
    const expected = Math.max(0, round2(l.ordered - l.received));
    if (!counted && !expected) continue;
    out[counted === expected ? 'full' : counted < expected ? 'short' : 'over'].push({ product_id: l.product_id, product_name: l.product_name, unit: l.unit, counted, expected });
  }
  for (const i of items.filter((x) => !lines.some((l) => l.product_id === x.product_id))) {
    const p = products.find((x) => x.product_id === i.product_id);
    out[order ? 'extra' : 'full'].push({ product_id: i.product_id, product_name: p?.product_name, unit: p?.unit, counted: i.quantity, expected: 0 });
  }
  return out;
}

/** กันนับรัว: ต้องเห็นเลขเดิมซ้ำ 2 ภาพ (กันอ่านเพี้ยน) และถือค้างไว้นานแค่ไหนก็นับครั้งเดียว จนกว่าจะหายไปจากกล้องเกิน gapMs */
export function scanGate(gapMs = 1000) {
  const seen = new Map();
  return (code, now) => {
    const s = seen.get(code);
    if (!s || now - s.last > gapMs) { seen.set(code, { last: now, counted: false }); return false; }
    s.last = now;
    if (s.counted) return false;
    s.counted = true;
    return true;
  };
}

/** เลขชุดรับของ (กันกดซ้ำ) — crypto.randomUUID ไม่มีในหน้าเว็บที่เปิดด้วย http */
export function newReceiptId(c = globalThis.crypto) {
  if (c.randomUUID) return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
