// Manager (staff web): purchase orders and receiving, manual stock adjust / waste, barcode search, inventory history.
// Quantities are checked against the database; received stock must equal packs x products.pack_size.
import { test, expect } from '../../fixtures.mjs';
import { bangkokToday } from '../../lib/dates.mjs';
import { NAME_PREFIX, answerAsk, qtyText, stockOf, upsertProduct, pageAs } from './helpers.mjs';

const PACK_NAME = 'ทดสอบผู้จัดการ น้ำยาแบบขวด';
const PLAIN_NAME = 'ทดสอบผู้จัดการ สินค้าชิ้นเดียว';
const SUPPLIER = 'ทดสอบผู้จัดการ ซัพพลายเออร์';
const BARCODE = 'E2E-MGR-0001';
const PACK_SIZE = 500; // 1 ขวด = 500 ml
const THRESHOLD = 1000;

const S = {};
async function setup(api, db) {
  const admin = await api('admin');
  const manager = await api('manager');
  S.packId = await upsertProduct(admin, manager, db, { name: PACK_NAME, barcode: BARCODE, unit: 'ml', packUnit: 'ขวด', packSize: PACK_SIZE, price: 0, cost: 450, min: THRESHOLD, stock: 0 });
  S.plainId = await upsertProduct(admin, manager, db, { name: PLAIN_NAME, unit: 'ชิ้น', price: 120, cost: 7, min: 2, stock: 50 });
  let sup = (await db.query('SELECT supplier_id FROM suppliers WHERE supplier_name=$1', [SUPPLIER])).rows[0];
  if (!sup) {
    const res = await manager.post('/api/suppliers', { data: { supplier_name: SUPPLIER, phone: '0800000000' } });
    expect(res.status(), await res.text()).toBe(201);
    sup = await res.json();
  }
  S.supplierId = sup.supplier_id;
  return { admin, manager };
}
const poCard = (page, poNumber) => page.locator('div.card').filter({ has: page.locator('b', { hasText: poNumber }) });
async function latestPoFor(db, productId) {
  const { rows: [po] } = await db.query(
    `SELECT po.* FROM purchase_orders po JOIN purchase_order_details d USING (po_id) WHERE d.product_id=$1 ORDER BY po.po_id DESC LIMIT 1`, [productId]);
  return po;
}
async function logsOf(db, productId, { type, poId } = {}) {
  const { rows } = await db.query(
    `SELECT l.transaction_type, l.quantity::float AS quantity, l.stock_after::float AS stock_after, l.note, l.created_by, l.po_id
       FROM inventory_logs l WHERE l.product_id=$1 AND ($2::text IS NULL OR l.transaction_type=$2) AND ($3::int IS NULL OR l.po_id=$3) ORDER BY l.log_id`, [productId, type ?? null, poId ?? null]);
  return rows;
}

test.describe('manager: purchase orders and receiving @staff', () => {
  test.use({ role: 'manager' });

  test('"⚡ เติมสินค้าที่ต่ำกว่า Threshold" appends to what was typed; saved PO received once adds packs x pack_size and logs it', async ({ page, db, api }) => {
    test.setTimeout(120_000);
    const { manager } = await setup(api, db);
    const lowNow = (await (await manager.get('/api/products')).json()).filter((p) => p.stock_status !== 'OK');
    expect(lowNow.map((p) => p.product_id)).toContain(S.packId);
    expect(lowNow.map((p) => p.product_id)).not.toContain(S.plainId);
    const stockPlainBefore = await stockOf(db, S.plainId);
    expect(await stockOf(db, S.packId)).toBe(0);

    await page.goto('/purchase-orders');
    await page.getByRole('button', { name: '+ สร้าง PO' }).click();
    const dialog = page.getByRole('dialog', { name: 'สร้างใบสั่งซื้อ' });
    await expect(dialog.getByRole('button', { name: 'บันทึก PO' })).toBeDisabled();
    await expect(dialog.getByText('กด “+ เพิ่มรายการ” เพื่อใส่สินค้าอย่างน้อย 1 รายการ')).toBeVisible(); // says why
    // a line typed by hand first
    await dialog.getByRole('button', { name: '+ เพิ่มรายการ' }).click();
    await dialog.getByLabel('สินค้ารายการที่ 1', { exact: true }).selectOption({ label: PLAIN_NAME });
    await dialog.getByLabel('จำนวนรายการที่ 1', { exact: true }).fill('3');
    await dialog.getByLabel('ราคาต่อหน่วยรายการที่ 1', { exact: true }).fill('7');
    // the shortcut button shows how many low products it will add
    const bolt = dialog.getByRole('button', { name: /⚡ เติมสินค้าที่ต่ำกว่า Threshold/ });
    await expect(bolt).toContainText(`(${lowNow.length})`);
    await bolt.click();
    const selects = dialog.locator('select[aria-label^="สินค้ารายการที่"]');
    await expect(selects).toHaveCount(1 + lowNow.length);
    await expect(selects.first()).toHaveValue(String(S.plainId));          // not overwritten, still first
    await expect(dialog.getByLabel('จำนวนรายการที่ 1', { exact: true })).toHaveValue('3');
    await expect(dialog.getByLabel('ราคาต่อหน่วยรายการที่ 1', { exact: true })).toHaveValue('7');
    const values = await selects.evaluateAll((els) => els.map((e) => Number(e.value)));
    expect(values.slice(1).sort((a, b) => a - b)).toEqual(lowNow.map((p) => p.product_id).sort((a, b) => a - b));
    // pressing it again must not duplicate anything
    await bolt.click();
    await expect(selects).toHaveCount(1 + lowNow.length);
    // pack products default to "pack", single-unit products to the base unit, price from cost_price
    const packIdx = values.indexOf(S.packId) + 1;
    await expect(dialog.getByLabel(`หน่วยรายการที่ ${packIdx}`, { exact: true })).toHaveValue('PACK');
    await expect(dialog.getByLabel(`ราคาต่อหน่วยรายการที่ ${packIdx}`, { exact: true })).toHaveValue('450');

    // keep only my pack product (+ the manual line): remove the other suggested lines from the bottom up
    for (let i = values.length; i >= 2; i--) {
      if (values[i - 1] !== S.packId) await dialog.getByRole('button', { name: `ลบรายการที่ ${i}` }).click();
    }
    await expect(selects).toHaveCount(2);
    await dialog.getByLabel('จำนวนรายการที่ 2', { exact: true }).fill('2');
    await dialog.getByLabel('ราคาต่อหน่วยรายการที่ 2', { exact: true }).fill('30');
    await dialog.locator('select').first().selectOption({ label: SUPPLIER });
    await dialog.getByRole('button', { name: 'บันทึก PO' }).click();
    await expect(dialog).toBeHidden();

    const po = await latestPoFor(db, S.packId);
    expect(po.status).toBe('ORDERED');
    expect(po.supplier_id).toBe(S.supplierId);
    expect(Number(po.total_cost)).toBe(2 * 30 + 3 * 7);
    const { rows: details } = await db.query('SELECT product_id, unit_type, quantity_ordered, unit_cost::float AS unit_cost, subtotal::float AS subtotal FROM purchase_order_details WHERE po_id=$1 ORDER BY po_detail_id', [po.po_id]);
    expect(details).toEqual([
      { product_id: S.plainId, unit_type: 'BASE', quantity_ordered: 3, unit_cost: 7, subtotal: 21 },
      { product_id: S.packId, unit_type: 'PACK', quantity_ordered: 2, unit_cost: 30, subtotal: 60 },
    ]);
    const card = poCard(page, po.po_number);
    await expect(card).toContainText(SUPPLIER);
    await expect(card).toContainText('สั่งแล้ว');
    await expect(card).toContainText(`${PACK_NAME} 2 แพ็ก (×${PACK_SIZE} ml)`.replace('แพ็ก', 'แพ็ก'));
    // ordering does not move stock
    expect(await stockOf(db, S.packId)).toBe(0);

    // --- receive it
    await expect(card.getByRole('button', { name: /รับครบ/ })).toHaveCount(0); // รับได้ทางเดียวคือนับของจริง
    await card.getByRole('link', { name: 'สแกนรับของ' }).click();
    for (const [name, n] of [[PACK_NAME, 2], [PLAIN_NAME, 3]]) {
      await page.getByLabel(/พิมพ์ชื่อ หรือเลข/).fill(name); await page.keyboard.press('Enter');
      await page.getByLabel(`จำนวน ${name}`).fill(String(n));
    }
    await page.getByRole('button', { name: 'ตรวจก่อนรับเข้า' }).click();
    await expect(page.getByRole('region', { name: 'ครบตามสั่ง' }).getByRole('listitem')).toHaveCount(2);
    await page.getByRole('button', { name: 'ยืนยันรับเข้าสต๊อก' }).click();
    await expect(page.getByRole('heading', { name: 'รับของเข้าสต๊อกแล้ว' })).toBeVisible();
    await page.goto('/purchase-orders');
    await expect(card).toContainText('รับของแล้ว');
    expect(await stockOf(db, S.packId)).toBe(2 * PACK_SIZE);        // 2 packs x 500 ml
    expect(await stockOf(db, S.plainId)).toBe(stockPlainBefore + 3); // pack_size 1
    const { rows: [after] } = await db.query('SELECT status, received_date FROM purchase_orders WHERE po_id=$1', [po.po_id]);
    expect(after.status).toBe('RECEIVED');
    expect(after.received_date).not.toBeNull();
    const l = await logsOf(db, S.packId, { type: 'PURCHASE', poId: po.po_id });
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ quantity: 2 * PACK_SIZE, stock_after: 2 * PACK_SIZE });
    expect(l[0].note).toContain(po.po_number);
    expect(l[0].created_by).not.toBeNull();
    // a received PO offers no more buttons, and the API refuses a second receive without touching stock
    await expect(card.getByRole('button')).toHaveCount(0);
    await expect(card.getByRole('link')).toHaveCount(0);
    const again = await manager.post(`/api/purchase-orders/${po.po_id}/receive`);
    expect(again.status()).toBe(400);
    expect(await stockOf(db, S.packId)).toBe(2 * PACK_SIZE);
    expect(await logsOf(db, S.packId, { type: 'PURCHASE', poId: po.po_id })).toHaveLength(1);
    // the stock page shows the new quantity in ml
    await page.goto('/stock');
    await page.getByLabel('ค้นหาสินค้า').fill(PACK_NAME);
    await expect(page.locator('tr', { hasText: PACK_NAME })).toContainText(qtyText(2 * PACK_SIZE, 'ml'));
  });

  test('cancelling a PO that was not received changes no stock; a cancelled PO cannot be received', async ({ page, db, api }) => {
    const { manager } = await setup(api, db);
    const res = await manager.post('/api/purchase-orders', { data: { supplier_id: S.supplierId, items: [{ product_id: S.packId, unit_type: 'PACK', quantity_ordered: 4, unit_cost: 450 }] } });
    expect(res.status(), await res.text()).toBe(201);
    const po = await res.json();
    const before = await stockOf(db, S.packId);
    await page.goto('/purchase-orders');
    const card = poCard(page, po.po_number);
    await card.getByRole('button', { name: 'ยกเลิก', exact: true }).click();
    const d = page.getByRole('dialog', { name: `ยกเลิก ${po.po_number}?` });
    await d.getByRole('button', { name: 'ไม่ยกเลิก' }).click();           // backing out keeps it
    expect((await db.query('SELECT status FROM purchase_orders WHERE po_id=$1', [po.po_id])).rows[0].status).toBe('ORDERED');
    await card.getByRole('button', { name: 'ยกเลิก', exact: true }).click();
    await page.getByRole('dialog', { name: `ยกเลิก ${po.po_number}?` }).getByRole('button', { name: 'ยกเลิก PO' }).click();
    await expect(card).toContainText('ยกเลิก');
    await expect(card.getByRole('button')).toHaveCount(0);
    expect((await db.query('SELECT status FROM purchase_orders WHERE po_id=$1', [po.po_id])).rows[0].status).toBe('CANCELLED');
    expect(await stockOf(db, S.packId)).toBe(before);
    expect((await manager.post(`/api/purchase-orders/${po.po_id}/receive`)).status()).toBe(400);
    expect((await manager.post(`/api/purchase-orders/${po.po_id}/cancel`)).status()).toBe(400);
    expect(await stockOf(db, S.packId)).toBe(before);
    expect(await logsOf(db, S.packId, { poId: po.po_id })).toHaveLength(0);
  });
});

test.describe('manager: stock page, waste and barcode @staff', () => {
  test.use({ role: 'manager' });

  test('count in bottles, receive, adjust down and throw away waste: each writes a log with the reason; too much waste is refused', async ({ page, db, api, guard }) => {
    guard.allow(/status of 409/); // the over-sized waste below is refused with 409 on purpose
    const { manager } = await setup(api, db);
    const modal = () => page.getByRole('dialog', { name: `ปรับสต๊อก: ${PACK_NAME}` });
    const open = async () => {
      await page.goto('/stock');
      await page.getByLabel('ค้นหาสินค้า').fill(PACK_NAME);
      await page.locator('tr', { hasText: PACK_NAME }).getByRole('button', { name: 'รับเข้า/ปรับ' }).click();
    };

    await open();
    const d = modal();
    await expect(d).toContainText('คงเหลือปัจจุบัน 0 ml');
    await expect(d.getByLabel('ประเภท').locator('option')).toHaveText(['รับของเข้า (+)', 'ทิ้งของเสีย/หมดอายุ (−)', 'ปรับยอดให้ตรงของจริง (+/−)']);
    await expect(d.getByRole('checkbox')).toBeChecked();                          // counts in bottles by default
    await expect(d.getByLabel(/^จำนวน/)).toBeVisible();
    // nothing typed: the button is disabled and says why
    await expect(d.getByRole('button', { name: 'บันทึก', exact: true })).toBeDisabled();
    await expect(d.getByText('ใส่จำนวนก่อน')).toBeVisible();
    await d.getByLabel(/^จำนวน/).fill('3');
    await expect(d.getByText('ใส่เหตุผลก่อน')).toBeVisible();
    await expect(d.getByText(`= ${qtyText(3 * PACK_SIZE, 'ml')}`)).toBeVisible(); // hint shows the ml
    await d.getByLabel('เหตุผล (บังคับ)').fill('รับของจากซัพพลายเออร์ ทดสอบ');
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d).toBeHidden();
    expect(await stockOf(db, S.packId)).toBe(3 * PACK_SIZE);

    // stocktake: counted 1 bottle less than the system says
    await open();
    await modal().getByLabel('ประเภท').selectOption('ADJUST');
    await modal().getByLabel(/^จำนวน/).fill('-1');
    await modal().getByLabel('เหตุผล (บังคับ)').fill('นับสต๊อกประจำสัปดาห์ ขาด 1 ขวด');
    await modal().getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(modal()).toBeHidden();
    expect(await stockOf(db, S.packId)).toBe(2 * PACK_SIZE);

    // waste in ml (untick "count as bottles")
    await open();
    await modal().getByLabel('ประเภท').selectOption('DAMAGE');
    await modal().getByRole('checkbox').uncheck();
    await modal().getByLabel(/^จำนวน/).fill('120');
    await modal().getByLabel('เหตุผล (บังคับ)').fill('ขวดแตก ทดสอบ');
    await modal().getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(modal()).toBeHidden();
    expect(await stockOf(db, S.packId)).toBe(2 * PACK_SIZE - 120);

    // throwing away more than exists is refused with a readable message, stock unchanged
    await open();
    await modal().getByLabel('ประเภท').selectOption('DAMAGE');
    await modal().getByLabel(/^จำนวน/).fill('50');                                // 50 bottles = 25,000 ml
    await modal().getByLabel('เหตุผล (บังคับ)').fill('ทิ้งเกินจำนวน ทดสอบ');
    await modal().getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(modal().getByRole('alert')).toContainText('ไม่เพียงพอ');
    expect(await stockOf(db, S.packId)).toBe(2 * PACK_SIZE - 120);
    await page.keyboard.press('Escape');

    const logs = await logsOf(db, S.packId);
    const last3 = logs.slice(-3);
    expect(last3.map((x) => [x.transaction_type, x.quantity])).toEqual([['PURCHASE', 1500], ['ADJUST', -500], ['DAMAGE', -120]]);
    expect(last3.map((x) => x.note)).toEqual(['รับของจากซัพพลายเออร์ ทดสอบ', 'นับสต๊อกประจำสัปดาห์ ขาด 1 ขวด', 'ขวดแตก ทดสอบ']);
    expect(last3.map((x) => x.stock_after)).toEqual([1500, 1000, 880]);
    expect(last3.every((x) => x.created_by != null)).toBe(true);
    // the page shows the new quantity and the low-stock badge (880 <= 1000)
    await page.goto('/stock');
    await page.getByLabel('ค้นหาสินค้า').fill(PACK_NAME);
    await expect(page.locator('tr', { hasText: PACK_NAME })).toContainText(qtyText(880, 'ml'));
    await expect(page.locator('tr', { hasText: PACK_NAME })).toContainText('ใกล้หมด');
    const { rows: [audit] } = await db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action='ADJUST_STOCK' AND target_id=$1`, [S.packId]);
    expect(audit.n).toBeGreaterThanOrEqual(3);
    void manager;
  });

  test('search box finds a product by barcode (partial or full); API has no barcode filter, only the full list carries barcodes', async ({ page, db, api }) => {
    const { manager } = await setup(api, db);
    await page.goto('/stock');
    const box = page.getByLabel('ค้นหาสินค้า');
    await box.fill(BARCODE);
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr')).toContainText(PACK_NAME);
    await box.fill('MGR-000');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    const placeholder = await box.getAttribute('placeholder');
    const shownBarcode = await page.locator('tbody tr').first().textContent();
    test.info().annotations.push(
      { type: 'barcode-lookup', description: `Stock page search matches name OR barcode (substring, case-sensitive); placeholder="${placeholder}"; barcode printed in the row: ${shownBarcode.includes(BARCODE)}` });
    // API: GET /api/products returns barcode for every product; there is no ?barcode= filter or /by-barcode route
    const all = await (await manager.get('/api/products')).json();
    expect(all.find((p) => p.barcode === BARCODE)?.product_id).toBe(S.packId);
    const filtered = await (await manager.get(`/api/products?barcode=${BARCODE}`)).json();
    test.info().annotations.push({ type: 'barcode-api', description: `GET /api/products?barcode= returns ${filtered.length} of ${all.length} rows (filter ${filtered.length === 1 ? 'supported' : 'NOT supported'})` });
  });

  test('searching for something that does not exist says so instead of showing an empty table @UX-07', async ({ page, db, api }) => {
    await setup(api, db);
    await page.goto('/stock');
    await page.getByLabel('ค้นหาสินค้า').fill('ไม่มีสินค้านี้แน่นอน-0000');
    await expect(page.locator('tbody tr')).toHaveCount(0);
    await expect(page.getByText(/ไม่พบ|ไม่มีสินค้า/).first()).toBeVisible();
  });
});

test.describe('staff stock page: receiving only @staff', () => {
  test.use({ role: 'staff' });
  test('plain staff can receive stock but is not offered waste / stocktake, and the API refuses to lower stock', async ({ page, db, api }) => {
    await setup(api, db);
    await page.goto('/stock');
    await page.getByLabel('ค้นหาสินค้า').fill(PLAIN_NAME);
    await page.locator('tr', { hasText: PLAIN_NAME }).getByRole('button', { name: 'รับเข้า/ปรับ' }).click();
    const d = page.getByRole('dialog', { name: `ปรับสต๊อก: ${PLAIN_NAME}` });
    await expect(d.getByLabel('ประเภท').locator('option')).toHaveText(['รับของเข้า (+)']);
    const staff = await api('staff');
    const before = await stockOf(db, S.plainId);
    const res = await staff.post(`/api/products/${S.plainId}/adjust`, { data: { type: 'DAMAGE', quantity: 1, reason: 'ลองทิ้งของ' } });
    expect(res.status()).toBe(400);
    expect(await stockOf(db, S.plainId)).toBe(before);
    expect((await staff.get('/api/purchase-orders')).status()).toBe(403);
  });
});

test.describe('manager: inventory history filters @staff', () => {
  test.use({ role: 'manager' });

  test('history shows who/what/why and filters by type and by date', async ({ page, db, api }) => {
    const { manager } = await setup(api, db);
    for (const body of [
      { type: 'PURCHASE', quantity: 500, reason: 'ประวัติทดสอบ รับเข้า' },
      { type: 'DAMAGE', quantity: 100, reason: 'ประวัติทดสอบ ของเสีย' },
    ]) expect((await manager.post(`/api/products/${S.packId}/adjust`, { data: body })).status()).toBe(200);
    const mine = page.locator('tbody tr', { hasText: PACK_NAME });
    await page.goto('/inventory-logs');
    await expect(mine.filter({ hasText: 'ประวัติทดสอบ รับเข้า' }).first()).toContainText('รับเข้า');
    await expect(mine.filter({ hasText: 'ประวัติทดสอบ ของเสีย' }).first()).toContainText('ของเสีย');
    await expect(mine.filter({ hasText: 'ประวัติทดสอบ ของเสีย' }).first()).toContainText('-100 ml');
    // type filter
    await page.getByLabel('ประเภทรายการ').selectOption('DAMAGE');
    await expect(mine.filter({ hasText: 'ประวัติทดสอบ ของเสีย' }).first()).toBeVisible();
    await expect(mine.filter({ hasText: 'ประวัติทดสอบ รับเข้า' })).toHaveCount(0);
    await page.getByLabel('ประเภทรายการ').selectOption('');
    // date filter: yesterday only -> nothing of today's; yesterday..today -> it is back
    const t = bangkokToday();
    const yesterday = new Date(`${t}T00:00:00Z`); yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const y = yesterday.toISOString().slice(0, 10);
    await page.getByLabel('ตั้งแต่วันที่').fill(y);
    await page.getByLabel('ถึงวันที่').fill(y);
    await expect(mine.filter({ hasText: 'ประวัติทดสอบ' })).toHaveCount(0);
    await page.getByLabel('ถึงวันที่').fill(t);
    await expect(mine.filter({ hasText: 'ประวัติทดสอบ รับเข้า' }).first()).toBeVisible();
    // the API itself can filter by product
    const rows = await (await manager.get(`/api/inventory-logs?from=${t}&to=${t}&product_id=${S.plainId}`)).json();
    expect(rows.every((r) => r.product_id === S.plainId)).toBe(true);
  });

  test('history can be narrowed to one product from the page (the API supports it) @UX-08', async ({ page, db, api }) => {
    await setup(api, db);
    await page.goto('/inventory-logs');
    // any control that picks a product: a select/combobox/searchbox labelled with "สินค้า"
    await expect(page.getByRole('combobox', { name: /สินค้า/ }).or(page.getByRole('searchbox', { name: /สินค้า/ })).or(page.getByRole('textbox', { name: /สินค้า/ }))).toBeVisible();
  });
});
void NAME_PREFIX; void answerAsk; void pageAs;
