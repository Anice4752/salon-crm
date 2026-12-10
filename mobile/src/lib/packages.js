// แพ็กเกจบริการ (Voucher แบบใหม่ 9 ธ.ค. 2026) — สัญญาเดียวกับ web/src/lib/packages.js (แอปนำเข้าโค้ดเว็บไม่ได้)

/** บรรทัดสรุปบัตรของลูกค้า เช่น "ตัดผม · เหลือ 4/6 ครั้ง" */
export function cardSummary(card) {
  if (card.legacy) return `${card.voucher_name} · แบบเดิม — ใช้ไม่ได้แล้ว`;
  return `${card.service_name} · เหลือ ${Number(card.remaining_treatments)}/${card.total_uses} ครั้ง`;
}

/** บัตรที่ใช้กับบิลนี้ได้: ใช้ได้อยู่และบริการของบัตรอยู่ในบิล (บิลละ 1 แพ็กเกจ) */
export function usableForBill(cards, lines) {
  const services = new Set((lines || []).filter((l) => l.item_type === 'SERVICE').map((l) => l.service_id));
  return (cards || []).find((c) => c.usable && services.has(c.service_id));
}

/** แพ็กเกจที่เลือกให้อัตโนมัติตอนเปิดเช็คบิล — ถ้าพนักงานเลือกเองแล้ว (รวม "ไม่ใช้") ไม่เลือกทับ เพื่อไม่ตัดแพ็กเกจโดยไม่ตั้งใจ */
export function autoVoucher(cards, lines, { current, touched }) {
  if (touched || current) return null;
  return usableForBill(cards, lines)?.customer_voucher_id ?? null;
}
