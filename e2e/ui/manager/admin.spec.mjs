// Admin (staff web, role "admin"): every settings page - products, presets, services, promotions, packages, staff,
// customer password reset, tables (shown on the customer web), audit log and the shop QR page.
// Outcomes are checked in the database; test data is named "ทดสอบแอดมิน ..." and shared things (tables) are restored.
import { createRequire } from 'node:module';
import { test, expect, installGuard } from '../../fixtures.mjs';
import { uniquePhone } from '../../lib/accounts.mjs';
import { apiRegister, freeSlot, signIn, PASSWORD } from '../../lib/customer.mjs';
import { bangkokToday } from '../../lib/dates.mjs';
import { API_URL, CUSTOMER_URL } from '../../playwright.config.mjs';
import { guardApiContext } from '../../lib/api-guard.mjs';
import { makeBill, newCustomer, pickFreeTable, SVC_HAIRCUT } from './helpers.mjs';

const require = createRequire(import.meta.url);
const SFX = Math.random().toString(36).slice(2, 7);
const P = 'ทดสอบแอดมิน';
const addDays = (n) => { const d = new Date(`${bangkokToday()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const row = (page, text) => page.locator('tr', { hasText: text });
/** Close a form; when it has unsaved typing the page asks first - throw the typing away. */
async function closeForm(page) {
  await page.keyboard.press('Escape');
  const discard = page.getByRole('button', { name: 'ปิดและทิ้งข้อมูล' });
  await discard.waitFor({ timeout: 1500 }).then(() => discard.click()).catch(() => {});
}

test.describe('admin: products @staff', () => {
  test.use({ role: 'admin' });
  const NAME = `${P} สินค้า ${SFX}`;
  const BARCODE = `E2E-ADM-${SFX}`;

  async function fillProduct(d, f) {
    if (f.name != null) await d.getByLabel('ชื่อสินค้า').fill(f.name);
    if (f.barcode != null) await d.getByLabel('บาร์โค้ด').fill(f.barcode);
    if (f.packUnit != null) await d.getByLabel('หน่วยแพ็ก').fill(f.packUnit);
    if (f.packSize != null) await d.getByLabel(/^1 แพ็ก =/).fill(String(f.packSize));
    if (f.min != null) await d.getByLabel(/^Threshold/).fill(String(f.min));
    if (f.initial != null) await d.getByLabel(/^สต๊อกเริ่มต้น/).fill(String(f.initial));
    if (f.price != null) await d.getByLabel(/^ราคาขาย/).fill(String(f.price));
    if (f.cost != null) await d.getByLabel(/^ราคาทุน/).fill(String(f.cost));
  }
  /** make sure the barcode owner exists (so tests can run alone) */
  async function ensureOwner(admin, db) {
    const found = await db.query('SELECT product_id FROM products WHERE product_name=$1', [NAME]);
    if (found.rowCount) return;
    const res = await admin.post('/api/products', { data: { product_name: NAME, barcode: BARCODE, unit: 'ml', price: 0, min_stock_level: 0, initial_stock: 0 } });
    expect(res.status(), await res.text()).toBe(201);
  }

  test('create a product (bottle pack, threshold, opening stock), see it listed, edit its price; opening stock is logged', async ({ page, db }) => {
    await page.goto('/admin/products');
    await page.getByRole('button', { name: '+ เพิ่มสินค้า' }).click();
    const d = page.getByRole('dialog', { name: 'เพิ่มสินค้า' });
    await fillProduct(d, { name: NAME, barcode: BARCODE, packUnit: 'ขวด', packSize: 250, min: 100, initial: 500, price: 0, cost: 90 });
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d).toBeHidden();
    const { rows: [p] } = await db.query('SELECT * FROM products WHERE product_name=$1', [NAME]);
    expect(p).toMatchObject({ barcode: BARCODE, unit: 'ml', pack_unit: 'ขวด', pack_size: 250 });
    expect(Number(p.min_stock_level)).toBe(100);
    expect(Number(p.current_stock)).toBe(500);
    expect(Number(p.cost_price)).toBe(90);
    const { rows: logs } = await db.query('SELECT transaction_type, quantity::float AS q, note FROM inventory_logs WHERE product_id=$1', [p.product_id]);
    expect(logs).toEqual([{ transaction_type: 'PURCHASE', q: 500, note: 'สต๊อกเริ่มต้น' }]);
    const r = row(page, NAME);
    await expect(r).toContainText(BARCODE);
    await expect(r).toContainText('500 ml');
    await expect(r).toContainText('ใช้ในร้าน'); // price 0
    // edit: price only; the form says stock is changed on the stock page (no stock field)
    await r.getByRole('button', { name: 'แก้ไข' }).click();
    const e = page.getByRole('dialog', { name: 'แก้ไขสินค้า' });
    await expect(e.getByLabel(/^สต๊อกเริ่มต้น/)).toHaveCount(0);
    await fillProduct(e, { price: 199 });
    await e.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(e).toBeHidden();
    await expect(row(page, NAME)).toContainText('฿199');
    const { rows: [after] } = await db.query('SELECT price::float AS price, current_stock::float AS s FROM products WHERE product_id=$1', [p.product_id]);
    expect(after).toEqual({ price: 199, s: 500 });
    const { rows: [a] } = await db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE target_type='products' AND target_id=$1 AND action IN ('CREATE_PRODUCT','UPDATE_PRODUCT')`, [p.product_id]);
    expect(a.n).toBe(2);
  });

  test('a duplicate barcode is refused (nothing is created) and the form stays open with an error', async ({ page, db, api, guard }) => {
    guard.allow(/status of 409/);
    await ensureOwner(await api('admin'), db);
    await page.goto('/admin/products');
    await page.getByRole('button', { name: '+ เพิ่มสินค้า' }).click();
    const d = page.getByRole('dialog', { name: 'เพิ่มสินค้า' });
    await fillProduct(d, { name: `${NAME} สำเนา`, barcode: BARCODE, price: 10 });
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d.getByRole('alert')).toBeVisible();
    await expect(d).toBeVisible();
    expect((await db.query('SELECT 1 FROM products WHERE product_name=$1', [`${NAME} สำเนา`])).rowCount).toBe(0);
    await expect(d.getByLabel('ชื่อสินค้า')).toHaveValue(`${NAME} สำเนา`); // typed data is kept
  });

  test('the duplicate-barcode message says it is the barcode that is already used @UX-10', async ({ page, db, api, guard }) => {
    guard.allow(/status of 409/);
    await ensureOwner(await api('admin'), db);
    await page.goto('/admin/products');
    await page.getByRole('button', { name: '+ เพิ่มสินค้า' }).click();
    const d = page.getByRole('dialog', { name: 'เพิ่มสินค้า' });
    await fillProduct(d, { name: `${NAME} สำเนา 2`, barcode: BARCODE, price: 10 });
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d.getByRole('alert')).toContainText('บาร์โค้ด');
  });

  test('a negative price is refused with a message and nothing is saved', async ({ page, db, guard }) => {
    guard.allow(/status of 400/);
    await page.goto('/admin/products');
    await page.getByRole('button', { name: '+ เพิ่มสินค้า' }).click();
    const d = page.getByRole('dialog', { name: 'เพิ่มสินค้า' });
    await fillProduct(d, { name: `${NAME} ราคาติดลบ`, price: -5 });
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d.getByRole('alert')).toContainText('ราคา');
    expect((await db.query('SELECT 1 FROM products WHERE product_name=$1', [`${NAME} ราคาติดลบ`])).rowCount).toBe(0);
  });

  test('a new product category can be added from inside the product form and is picked automatically', async ({ page, db }) => {
    const cat = `${P} หมวด ${SFX}`;
    await page.goto('/admin/products');
    await page.getByRole('button', { name: '+ เพิ่มสินค้า' }).click();
    const d = page.getByRole('dialog', { name: 'เพิ่มสินค้า' });
    await d.getByRole('button', { name: '+', exact: true }).click();
    const ask = page.getByRole('dialog', { name: 'เพิ่มหมวดสินค้า' });
    await ask.getByRole('textbox').fill(cat);
    await ask.getByRole('button', { name: 'เพิ่ม', exact: true }).click();
    await expect(d.locator('select').first().locator('option:checked')).toHaveText(cat);
    expect((await db.query('SELECT 1 FROM product_categories WHERE category_name=$1', [cat])).rowCount).toBe(1);
    await closeForm(page);
  });
});

test.describe('admin: presets and services @staff', () => {
  test.use({ role: 'admin' });
  const PRESET = `${P} Preset ${SFX}`;
  const SERVICE = `${P} บริการ ${SFX}`;

  test('create a preset (service + two products), edit a quantity, switch it off; it leaves the front-desk list', async ({ page, db, api }) => {
    const { rows: prods } = await db.query(`SELECT product_id, product_name, unit FROM products WHERE unit='ml' AND product_name NOT LIKE 'ทดสอบ%' ORDER BY product_id LIMIT 2`);
    expect(prods).toHaveLength(2);
    await page.goto('/admin/presets');
    await page.getByRole('button', { name: '+ สร้าง Preset' }).click();
    const d = page.getByRole('dialog', { name: 'สร้าง Preset' });
    await d.getByLabel('ชื่อ Preset').fill(PRESET);
    await d.getByLabel(/^ผูกกับบริการ/).selectOption('5');
    await d.getByLabel('สินค้าแถวที่ 1', { exact: true }).selectOption(String(prods[0].product_id));
    await d.getByLabel('ปริมาณแถวที่ 1', { exact: true }).fill('12.5');
    await d.getByRole('button', { name: '+ เพิ่มสินค้า' }).click();
    await d.getByLabel('สินค้าแถวที่ 2', { exact: true }).selectOption(String(prods[1].product_id));
    await d.getByLabel('ปริมาณแถวที่ 2', { exact: true }).fill('3');
    await d.getByRole('button', { name: 'บันทึก Preset' }).click();
    await expect(d).toBeHidden();
    const { rows: [pr] } = await db.query('SELECT preset_id, service_id, is_active FROM presets WHERE preset_name=$1', [PRESET]);
    expect(pr).toMatchObject({ service_id: 5, is_active: true });
    const items = () => db.query('SELECT product_id, quantity_used::float AS q, unit FROM preset_items WHERE preset_id=$1 ORDER BY product_id', [pr.preset_id]).then((r) => r.rows);
    expect(await items()).toEqual([
      { product_id: prods[0].product_id, q: 12.5, unit: 'ml' }, { product_id: prods[1].product_id, q: 3, unit: 'ml' }]);
    const card = page.locator('div.card', { has: page.locator('b', { hasText: PRESET }) });
    await expect(card).toContainText('ทรีทเม้นท์บำรุง');
    await expect(card).toContainText('12.5 ml');
    // edit one quantity
    await card.getByRole('button', { name: 'แก้ไข' }).click();
    const e = page.getByRole('dialog', { name: 'แก้ไข Preset' });
    await e.getByLabel('ปริมาณแถวที่ 2', { exact: true }).fill('4');
    await e.getByRole('button', { name: 'บันทึก Preset' }).click();
    await expect(e).toBeHidden();
    expect((await items()).map((i) => i.q)).toEqual([12.5, 4]);
    // switch it off: still in the admin list (dimmed), no longer offered to the front desk
    const staff = await api('staff');
    expect((await (await staff.get('/api/presets')).json()).some((p) => p.preset_id === pr.preset_id)).toBe(true);
    await card.getByRole('button', { name: 'แก้ไข' }).click();
    const off = page.getByRole('dialog', { name: 'แก้ไข Preset' });
    await off.getByRole('checkbox', { name: 'เปิดใช้งาน' }).uncheck();
    await off.getByRole('button', { name: 'บันทึก Preset' }).click();
    await expect(card).toContainText('ปิดใช้งาน');
    expect((await (await staff.get('/api/presets')).json()).some((p) => p.preset_id === pr.preset_id)).toBe(false);
  });

  test('a preset with no product is refused with a message', async ({ page, db, guard }) => {
    guard.allow(/status of 400/);
    await page.goto('/admin/presets');
    await page.getByRole('button', { name: '+ สร้าง Preset' }).click();
    const d = page.getByRole('dialog', { name: 'สร้าง Preset' });
    await d.getByLabel('ชื่อ Preset').fill(`${PRESET} ว่าง`);
    await d.getByRole('button', { name: 'บันทึก Preset' }).click();
    await expect(d.getByRole('alert')).toContainText('อย่างน้อย 1');
    expect((await db.query('SELECT 1 FROM presets WHERE preset_name=$1', [`${PRESET} ว่าง`])).rowCount).toBe(0);
  });

  test('add a service category and a service, edit its price and duration; both saved and audited', async ({ page, db }) => {
    const cat = `${P} หมวดบริการ ${SFX}`;
    await page.goto('/admin/services');
    await page.getByRole('button', { name: '+ หมวด' }).click();
    const ask = page.getByRole('dialog', { name: 'เพิ่มหมวดบริการ' });
    await ask.getByRole('textbox').fill(cat);
    await ask.getByRole('button', { name: 'เพิ่ม', exact: true }).click();
    await expect(page.getByText('เพิ่มหมวดแล้ว')).toBeVisible();
    await page.getByRole('button', { name: '+ เพิ่มบริการ' }).click();
    const d = page.getByRole('dialog', { name: 'บริการ' });
    await d.getByLabel('ชื่อบริการ').fill(SERVICE);
    await d.locator('select').selectOption({ label: cat });
    await d.getByLabel('ราคา', { exact: true }).fill('450');
    await d.getByLabel(/^เวลามาตรฐาน/).fill('45');
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d).toBeHidden();
    const { rows: [s] } = await db.query('SELECT s.service_id, s.price::float AS price, s.duration_minutes, c.category_name FROM services s JOIN service_categories c USING (category_id) WHERE service_name=$1', [SERVICE]);
    expect(s).toMatchObject({ price: 450, duration_minutes: 45, category_name: cat });
    await expect(row(page, SERVICE)).toContainText('฿450');
    await row(page, SERVICE).getByRole('button', { name: 'แก้ไข' }).click();
    const e = page.getByRole('dialog', { name: 'บริการ' });
    await e.getByLabel('ราคา', { exact: true }).fill('480');
    await e.getByLabel(/^เวลามาตรฐาน/).fill('50');
    await e.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(e).toBeHidden();
    const { rows: [after] } = await db.query('SELECT price::float AS price, duration_minutes FROM services WHERE service_id=$1', [s.service_id]);
    expect(after).toEqual({ price: 480, duration_minutes: 50 });
    const { rows: acts } = await db.query(`SELECT action FROM audit_logs WHERE target_type='services' AND target_id=$1 ORDER BY audit_id`, [s.service_id]);
    expect(acts.map((a) => a.action)).toEqual(['CREATE_SERVICE', 'UPDATE_SERVICE']);
  });

  test('a service with a negative price or zero minutes is refused', async ({ page, db, guard }) => {
    guard.allow(/status of 400/);
    await page.goto('/admin/services');
    await page.getByRole('button', { name: '+ เพิ่มบริการ' }).click();
    const d = page.getByRole('dialog', { name: 'บริการ' });
    await d.getByLabel('ชื่อบริการ').fill(`${SERVICE} ผิด`);
    await d.getByLabel('ราคา', { exact: true }).fill('-1');
    await d.getByLabel(/^เวลามาตรฐาน/).fill('0');
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d.getByRole('alert')).toBeVisible();
    expect((await db.query('SELECT 1 FROM services WHERE service_name=$1', [`${SERVICE} ผิด`])).rowCount).toBe(0);
  });
});

test.describe('admin: promotions and packages @staff', () => {
  test.use({ role: 'admin' });
  const PROMO = `${P} โปร ${SFX}`;
  const PKG = `${P} แพ็กเกจ ${SFX}`;

  async function fillPromo(d, f) {
    if (f.name != null) await d.getByLabel('ชื่อโปรโมชัน').fill(f.name);
    if (f.type) await d.getByLabel('ประเภท').selectOption(f.type);
    if (f.value != null) await d.getByLabel('ส่วนลด', { exact: true }).fill(String(f.value));
    if (f.min != null) await d.getByLabel(/^ยอดขั้นต่ำ/).fill(String(f.min));
    if (f.start) await d.getByLabel('เริ่ม', { exact: true }).fill(f.start);
    if (f.end) await d.getByLabel('สิ้นสุด', { exact: true }).fill(f.end);
  }

  test('a promotion that ends before it starts is refused and not saved', async ({ page, db, guard }) => {
    guard.allow(/status of 400/);
    await page.goto('/promotions');
    await page.getByRole('button', { name: '+ สร้างโปรโมชัน' }).click();
    const d = page.getByRole('dialog', { name: 'สร้างโปรโมชัน' });
    await fillPromo(d, { name: `${PROMO} กลับด้าน`, value: 10, start: addDays(5), end: addDays(2) });
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d.getByRole('alert')).toContainText('วันสิ้นสุดต้องหลังวันเริ่ม');
    expect((await db.query('SELECT 1 FROM promotions WHERE promo_name=$1', [`${PROMO} กลับด้าน`])).rowCount).toBe(0);
  });

  test('promotion error messages use Thai field names, not raw ones like end_date @UX-11', async ({ page, guard }) => {
    guard.allow(/status of 400/);
    await page.goto('/promotions');
    await page.getByRole('button', { name: '+ สร้างโปรโมชัน' }).click();
    const d = page.getByRole('dialog', { name: 'สร้างโปรโมชัน' });
    await fillPromo(d, { name: `${PROMO} ชื่อฟิลด์`, value: 10, start: addDays(5), end: addDays(2) });
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d.getByRole('alert')).toBeVisible();
    await expect(d.getByRole('alert')).not.toContainText(/end_date|start_date|discount_value|promo_name/);
  });

  test('a percentage promotion over 100% is refused', async ({ page, db, guard }) => {
    guard.allow(/status of 400/);
    await page.goto('/promotions');
    await page.getByRole('button', { name: '+ สร้างโปรโมชัน' }).click();
    const d = page.getByRole('dialog', { name: 'สร้างโปรโมชัน' });
    await fillPromo(d, { name: `${PROMO} เกินร้อย`, value: 150, start: addDays(1), end: addDays(3) });
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d.getByRole('alert')).toContainText('100');
    expect((await db.query('SELECT 1 FROM promotions WHERE promo_name=$1', [`${PROMO} เกินร้อย`])).rowCount).toBe(0);
  });

  test('create a future promotion, see "not in range", open it again and the dates come back unchanged; edit the discount @BUG-08', async ({ page, db }) => {
    const start = addDays(2); const end = addDays(4);
    await page.goto('/promotions');
    await page.getByRole('button', { name: '+ สร้างโปรโมชัน' }).click();
    const d = page.getByRole('dialog', { name: 'สร้างโปรโมชัน' });
    await fillPromo(d, { name: PROMO, type: 'PERCENT', value: 10, min: 500, start, end });
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d).toBeHidden();
    const { rows: [p] } = await db.query(`SELECT promo_id, discount_type, discount_value::float AS v, min_spend::float AS m, to_char(start_date,'YYYY-MM-DD HH24:MI:SS') AS s, to_char(end_date,'YYYY-MM-DD HH24:MI:SS') AS e FROM promotions WHERE promo_name=$1`, [PROMO]);
    expect(p).toMatchObject({ discount_type: 'PERCENT', v: 10, m: 500, s: `${start} 00:00:00`, e: `${end} 23:59:59` });
    await expect(row(page, PROMO)).toContainText('10%');
    await expect(row(page, PROMO)).toContainText('ไม่อยู่ในช่วง');
    // re-open: the pickers must show the dates that were saved (no off-by-one from time zones)
    await row(page, PROMO).getByRole('button', { name: 'แก้ไข' }).click();
    const e = page.getByRole('dialog', { name: 'แก้ไขโปรโมชัน' });
    await expect(e.getByLabel('เริ่ม', { exact: true })).toHaveValue(start);
    await expect(e.getByLabel('สิ้นสุด', { exact: true })).toHaveValue(end);
    await fillPromo(e, { value: 15 });
    await e.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(e).toBeHidden();
    const { rows: [after] } = await db.query(`SELECT discount_value::float AS v, to_char(start_date,'YYYY-MM-DD') AS s, to_char(end_date,'YYYY-MM-DD') AS e FROM promotions WHERE promo_id=$1`, [p.promo_id]);
    expect(after).toEqual({ v: 15, s: start, e: end }); // saving again must not move the dates
  });

  test('create a package, stop selling it, resume, delete it (never sold); a sold package cannot change service or be deleted', async ({ page, db, api, guard }) => {
    guard.allow(/status of 409/);
    const admin = await api('admin');
    await page.goto('/admin/vouchers');
    await page.getByRole('button', { name: '+ เพิ่มแพ็กเกจ' }).click();
    const d = page.getByRole('dialog', { name: 'เพิ่มแพ็กเกจ' });
    await d.getByLabel('ชื่อแพ็กเกจ').fill(PKG);
    await d.locator('select').selectOption('5');
    await d.getByLabel('จำนวนครั้ง').fill('3');
    await d.getByLabel(/^ราคาขาย/).fill('900');
    await d.getByLabel(/^อายุ/).fill('4');
    await expect(d.getByRole('status')).toContainText('ราคาปกติ'); // the saving line
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d).toBeHidden();
    const { rows: [v] } = await db.query('SELECT voucher_id, service_id, uses, price::float AS price, validity_months, is_active FROM vouchers WHERE voucher_name=$1', [PKG]);
    expect(v).toMatchObject({ service_id: 5, uses: 3, price: 900, validity_months: 4, is_active: true });
    await expect(row(page, PKG)).toContainText('ขายอยู่');
    // stop / resume
    await row(page, PKG).getByRole('button', { name: 'หยุดขาย' }).click();
    await page.getByRole('dialog', { name: `หยุดขาย ${PKG}?` }).getByRole('button', { name: 'หยุดขาย' }).click();
    await expect(row(page, PKG).locator('.badge')).toHaveText('หยุดขาย');
    expect((await db.query('SELECT is_active FROM vouchers WHERE voucher_id=$1', [v.voucher_id])).rows[0].is_active).toBe(false);
    await row(page, PKG).getByRole('button', { name: 'เปิดขาย' }).click();
    await page.getByRole('dialog', { name: `เปิดขาย ${PKG}?` }).getByRole('button', { name: 'เปิดขาย' }).click();
    await expect(row(page, PKG).locator('.badge')).toHaveText('ขายอยู่');
    // never sold: it can be deleted
    await row(page, PKG).getByRole('button', { name: 'ลบ', exact: true }).click();
    await page.getByRole('dialog', { name: `ลบ ${PKG}?` }).getByRole('button', { name: 'ลบ', exact: true }).click();
    await expect(row(page, PKG)).toHaveCount(0);
    expect((await db.query('SELECT 1 FROM vouchers WHERE voucher_id=$1', [v.voucher_id])).rowCount).toBe(0);

    // sold package (seed template with sold copies): the UI locks the service and explains, the API answers 409
    const SOLD = 'แพ็กเกจทรีทเม้นท์ 5 ครั้ง';
    const { rows: [sold] } = await db.query(`SELECT v.*, (SELECT count(*)::int FROM customer_vouchers c WHERE c.voucher_id=v.voucher_id) AS n FROM vouchers v WHERE voucher_name=$1`, [SOLD]);
    expect(sold.n).toBeGreaterThan(0);
    await expect(row(page, SOLD).getByRole('button', { name: 'ลบ', exact: true })).toHaveCount(0);
    await row(page, SOLD).getByRole('button', { name: 'แก้ไข' }).click();
    const e = page.getByRole('dialog', { name: 'แก้ไขแพ็กเกจ' });
    await expect(e).toContainText(`ขายไปแล้ว ${sold.n} ใบ`);
    await expect(e).toContainText('เปลี่ยนบริการไม่ได้');
    await expect(e.locator('select')).toBeDisabled();
    await closeForm(page);
    const body = { voucher_name: sold.voucher_name, service_id: 4, uses: sold.uses, price: Number(sold.price), validity_months: sold.validity_months, description: sold.description };
    const res = await admin.put(`/api/vouchers/${sold.voucher_id}`, { data: body });
    expect(res.status()).toBe(409);
    const err = (await res.json()).error;
    expect(err.code).toBe('VOUCHER_SOLD');
    expect(err.message).toContain('เปลี่ยนบริการไม่ได้');
    expect((await db.query('SELECT service_id FROM vouchers WHERE voucher_id=$1', [sold.voucher_id])).rows[0].service_id).toBe(5);
    expect((await admin.delete(`/api/vouchers/${sold.voucher_id}`)).status()).toBe(409);
  });
});

test.describe('admin: staff accounts @staff', () => {
  test.use({ role: 'admin' });
  const USER = `e2e_adm_${SFX}`;
  const NAME = `${P} พนักงาน ${SFX}`;
  const PASS = 'Passw0rd-e2e';
  test.afterAll(async ({ db }) => { await db.query('UPDATE staff SET is_active=FALSE WHERE staff_name LIKE $1', [`${P}%`]); });

  test('create a staff account in the UI -> they can log in; disable it -> login refused and refresh refused', async ({ page, db, api, browser, _guardStore, guard }) => {
    guard.allow(/status of 40[019]/);
    const phone = uniquePhone();
    await page.goto('/admin/staff');
    await page.getByRole('button', { name: '+ เพิ่มพนักงาน' }).click();
    const d = page.getByRole('dialog', { name: 'เพิ่มพนักงาน' });
    await d.getByLabel('ชื่อ', { exact: true }).fill(NAME);
    await d.getByLabel('เบอร์โทร').fill(phone);
    await d.getByLabel('ชื่อผู้ใช้').fill(USER);
    await d.getByLabel(/^รหัสผ่าน/).fill('short');
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d.getByRole('alert')).toContainText('8');                 // a too-short password is explained
    expect((await db.query('SELECT 1 FROM staff WHERE staff_name=$1', [NAME])).rowCount).toBe(0);
    await d.getByLabel(/^รหัสผ่าน/).fill(PASS);
    await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d).toBeHidden();
    const { rows: [s] } = await db.query('SELECT s.staff_id, s.is_active, r.role_name, sc.username FROM staff s JOIN roles r USING (role_id) JOIN staff_credentials sc USING (staff_id) WHERE s.staff_name=$1', [NAME]);
    expect(s).toMatchObject({ is_active: true, role_name: 'staff', username: USER });
    await expect(row(page, NAME)).toContainText('ใช้งาน');
    await expect(row(page, NAME)).toContainText('พนักงาน');

    // the same username again is refused with a message
    await page.getByRole('button', { name: '+ เพิ่มพนักงาน' }).click();
    const d2 = page.getByRole('dialog', { name: 'เพิ่มพนักงาน' });
    await d2.getByLabel('ชื่อ', { exact: true }).fill(`${NAME} ซ้ำ`);
    await d2.getByLabel('ชื่อผู้ใช้').fill(USER);
    await d2.getByLabel(/^รหัสผ่าน/).fill(PASS);
    await d2.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d2.getByRole('alert')).toContainText('ชื่อผู้ใช้');
    await closeForm(page);

    // the new account logs in: by API (tokens kept for later) and through the real login page in a fresh browser context
    const anon = await api('anon');
    const ok = await anon.post('/api/auth/staff/login', { data: { username: USER, password: PASS } });
    expect(ok.status(), await ok.text()).toBe(200);
    const tokens = await ok.json();
    const me = await anon.get('/api/auth/me', { headers: { Authorization: `Bearer ${tokens.accessToken}` } });
    expect((await me.json()).user.role).toBe('staff');
    const u = test.info().project.use;
    // signed out on purpose: /login sends a signed-in person straight to /tables
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, baseURL: u.baseURL, viewport: u.viewport, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
    await installGuard(ctx, _guardStore);
    const p2 = await ctx.newPage();
    await p2.goto('/login');
    await p2.getByLabel('ชื่อผู้ใช้').fill(USER);
    await p2.getByLabel('รหัสผ่าน').fill(PASS);
    await p2.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
    await p2.waitForURL(/\/tables/);
    await ctx.close();

    // disable it in the UI
    await page.goto('/admin/staff');
    await row(page, NAME).first().getByRole('button', { name: 'แก้ไข' }).click();
    const e = page.getByRole('dialog', { name: 'แก้ไขพนักงาน' });
    await e.getByRole('checkbox', { name: /เปิดใช้งาน/ }).uncheck();
    await e.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(e).toBeHidden();
    await expect(row(page, NAME).first()).toContainText('ปิดใช้งาน');
    expect((await db.query('SELECT is_active FROM staff WHERE staff_id=$1', [s.staff_id])).rows[0].is_active).toBe(false);

    const again = await anon.post('/api/auth/staff/login', { data: { username: USER, password: PASS } });
    expect(again.status()).toBe(401);
    expect((await again.json()).error.message).toContain('ปิดใช้งาน');
    expect((await anon.post('/api/auth/refresh', { data: { refreshToken: tokens.refreshToken } })).status()).toBe(401);
  });

  test('a disabled account\'s old access token stops working at once ("ปิด = ยกเลิกการเข้าระบบทันที") @BUG-07', async ({ db, api, guard }) => {
    guard.allow(/status of 40[19]/);
    const admin = await api('admin');
    const user = `e2e_tok_${SFX}`;
    const name = `${P} พนักงานโทเคน ${SFX}`;
    const made = await admin.post('/api/staff', { data: { staff_name: name, phone: uniquePhone(), role: 'staff', username: user, password: PASS } });
    expect(made.status(), await made.text()).toBe(201);
    const { staff_id: id } = await made.json();
    const anon = await api('anon');
    const tokens = await (await anon.post('/api/auth/staff/login', { data: { username: user, password: PASS } })).json();
    const hdr = { Authorization: `Bearer ${tokens.accessToken}` };
    expect((await anon.get('/api/products', { headers: hdr })).status()).toBe(200); // works while active
    const off = await admin.put(`/api/staff/${id}`, { data: { staff_name: name, phone: null, role: 'staff', is_active: false, username: user } });
    expect(off.status(), await off.text()).toBe(200);
    expect((await db.query('SELECT is_active FROM staff WHERE staff_id=$1', [id])).rows[0].is_active).toBe(false);
    const stale = await anon.get('/api/products', { headers: hdr });
    expect(stale.status(), 'a disabled account can still use its old access token').toBe(401);
  });

  test('plain staff cannot use the admin API', async ({ playwright, guard }) => {
    const staff = guardApiContext(await playwright.request.newContext({ baseURL: API_URL }), { entries: guard.entries }, API_URL);
    const login = await staff.post('/api/auth/staff/login', { data: { username: 'nan', password: 'staff1234' } });
    expect(login.status()).toBe(200);
    const { accessToken } = await login.json();
    const h = { Authorization: `Bearer ${accessToken}` };
    expect((await staff.get('/api/audit-logs', { headers: h })).status()).toBe(403);
    expect((await staff.get('/api/tables/all', { headers: h })).status()).toBe(403);
    expect((await staff.post('/api/products', { headers: h, data: { product_name: 'x', unit: 'ml', price: 1 } })).status()).toBe(403);
    expect((await staff.post('/api/staff', { headers: h, data: { staff_name: 'x' } })).status()).toBe(403);
    await staff.dispose();
  });
});

test.describe('admin: customer password reset @staff', () => {
  test.use({ role: 'admin' });
  test('reset a customer password in the UI: the new one works, the old one and the old session do not', async ({ page, api, guard }) => {
    guard.allow(/status of 40[01]/);
    const anon = await api('anon');
    const c = await apiRegister(anon, { name: `${P} ลูกค้ารีเซ็ต ${SFX}` });
    await page.goto(`/customers/${c.customerId}`);
    await page.getByRole('button', { name: 'ตั้งรหัสผ่านใหม่' }).click();
    const ask = page.getByRole('dialog', { name: 'ตั้งรหัสผ่านใหม่ให้ลูกค้า' });
    await ask.getByRole('textbox').fill('abc');
    await ask.locator('button[type=submit]').click();
    await expect(ask.getByRole('alert')).toContainText('อย่างน้อย 6'); // too short -> said in the box, which stays open; nothing changed
    expect((await anon.post('/api/auth/customer/login', { data: { phone: c.phone, password: PASSWORD } })).status()).toBe(200);
    const ask2 = page.getByRole('dialog', { name: 'ตั้งรหัสผ่านใหม่ให้ลูกค้า' });
    await ask2.getByRole('textbox').fill('NewPass-456');
    await ask2.locator('button[type=submit]').click();
    await expect(page.getByText('ตั้งรหัสผ่านใหม่แล้ว')).toBeVisible();
    expect((await anon.post('/api/auth/customer/login', { data: { phone: c.phone, password: 'NewPass-456' } })).status()).toBe(200);
    expect((await anon.post('/api/auth/customer/login', { data: { phone: c.phone, password: PASSWORD } })).status()).toBe(401);
    expect((await anon.post('/api/auth/refresh', { data: { refreshToken: c.session.refreshToken } })).status()).toBe(401);
  });
});

test.describe('admin: tables, audit and shop QR @staff', () => {
  test.use({ role: 'admin' });

  test('rename a table and give it a category: the customer booking page shows the new name, and hides the table for other categories; restored afterwards', async ({ page, db, api, browser, _guardStore }) => {
    test.setTimeout(120_000);
    const table = await pickFreeTable(db);
    const { rows: [orig] } = await db.query('SELECT display_name, category_ids FROM salon_tables WHERE table_number=$1', [table]);
    const NEW = `${P} โต๊ะ ${SFX}`;
    const admin = await api('admin');
    try {
      await db.query(`UPDATE salon_tables SET category_ids=NULL WHERE table_number=$1`, [table]); // whichever table is free: some already have a category
      await page.goto('/admin/tables');
      await page.getByRole('button', { name: `แก้ไขโต๊ะ ${table}` }).click();
      const d = page.getByRole('dialog', { name: `แก้ไขโต๊ะ ${table}` });
      await d.getByLabel('ชื่อที่ลูกค้าเห็น').fill(NEW);
      await d.getByRole('checkbox', { name: 'ตัด/สระ' }).check();
      await d.getByRole('button', { name: 'บันทึก', exact: true }).click();
      await expect(d).toBeHidden();
      const { rows: [t] } = await db.query('SELECT display_name, category_ids FROM salon_tables WHERE table_number=$1', [table]);
      expect(t).toEqual({ display_name: NEW, category_ids: [4] });
      await expect(page.locator('div.card', { hasText: NEW })).toContainText('ตัด/สระ');

      // customer side (booking page of the customer web)
      const slot = await freeSlot(db, { minutes: 75, tables: [table] });
      const me = await apiRegister(await api('anon'), { name: `${P} ลูกค้าดูโต๊ะ ${SFX}` });
      const context = await browser.newContext({ baseURL: CUSTOMER_URL, viewport: { width: 1366, height: 768 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' });
      await installGuard(context, _guardStore);
      const cp = await context.newPage();
      await signIn(cp, me.session);
      const seat = cp.locator(`.seat-card[data-table-number="${table}"]`);
      const choose = async () => {
        await cp.goto(`${CUSTOMER_URL}/booking.html`);
        await expect(cp.locator('#date')).toBeVisible();
        // the first visit has to pick the two services; the page remembers them (draft) on the next visit
        await cp.locator('.booking-service-card[data-service-id="4"]').waitFor({ state: 'attached' });
        if (/ 0 /.test(await cp.locator('#booking-selection-count').textContent())) {
          await expect(cp.locator('.booking-service-card[data-service-id="4"]')).toBeVisible();
          await cp.locator('.booking-service-card[data-service-id="4"]').click();
          await cp.locator('.booking-service-card[data-service-id="8"]').click();
        }
        await expect(cp.locator('#booking-selection-count')).toContainText('2');
        await cp.fill('#date', slot.date);
        await cp.locator('#date').dispatchEvent('change');
        await expect(cp.locator(`#time option[value="${slot.time}"]`)).toBeEnabled();
        await cp.selectOption('#time', slot.time);
      };
      await choose();
      await expect(seat).toBeVisible();
      await expect(seat).toContainText(NEW);
      // change the category to colouring only: the table no longer serves cut/wash, so it disappears from the picker
      await page.getByRole('button', { name: `แก้ไขโต๊ะ ${table}` }).click();
      const d2 = page.getByRole('dialog', { name: `แก้ไขโต๊ะ ${table}` });
      await d2.getByRole('checkbox', { name: 'ตัด/สระ' }).uncheck();
      await d2.getByRole('checkbox', { name: 'ทำสี' }).check();
      await d2.getByRole('button', { name: 'บันทึก', exact: true }).click();
      await expect(d2).toBeHidden();
      await choose();
      await expect(cp.locator('.seat-card').first()).toBeVisible();
      await expect(seat).toHaveCount(0);
      await context.close();
    } finally {
      await admin.put(`/api/tables/${table}`, { data: { display_name: orig.display_name, category_ids: orig.category_ids } });
    }
    const { rows: [back] } = await db.query('SELECT display_name, category_ids FROM salon_tables WHERE table_number=$1', [table]);
    expect(back).toEqual(orig);
  });

  test('the audit log lists what was just done (who, what, target, before/after) and filters by action', async ({ page, db, api }) => {
    const admin = await api('admin');
    const name = `${P} บริการออดิท ${SFX}`;
    const made = await admin.post('/api/services', { data: { service_name: name, price: 100, duration_minutes: 30 } });
    expect(made.status()).toBe(201);
    const svc = await made.json();
    expect((await admin.put(`/api/services/${svc.service_id}`, { data: { service_name: name, price: 120, duration_minutes: 30 } })).status()).toBe(200);
    const { rows: [me] } = await db.query(`SELECT s.staff_name FROM staff s JOIN staff_credentials sc USING (staff_id) WHERE sc.username='admin'`);
    await page.goto('/admin/audit');
    const mine = page.locator('tbody tr').filter({ hasText: `services #${svc.service_id}` });
    await expect(mine).toHaveCount(2);
    await expect(mine.filter({ hasText: 'CREATE_SERVICE' })).toContainText(me.staff_name);
    const upd = mine.filter({ hasText: 'UPDATE_SERVICE' });
    await upd.getByRole('button', { name: 'รายละเอียด' }).click();
    await expect(upd.locator('pre')).toContainText('before');
    await expect(upd.locator('pre')).toContainText('120');
    // action filter (with a bill voided here, so the log has one whatever ran before)
    const manager = await api('manager');
    const bill = await makeBill(manager, db, { customerId: (await newCustomer(api, { label: 'ออดิทถอยบิล' })).customerId, lines: [{ service: SVC_HAIRCUT }] });
    expect((await manager.post(`/api/orders/${bill.orderId}/void`, { data: { reason: 'ทดสอบออดิท' } })).status()).toBe(200);
    await page.reload();
    await page.getByLabel('กรองตามการกระทำ').selectOption('VOID_ORDER');
    const { rows: [v] } = await db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action='VOID_ORDER' AND acted_at::date = (NOW() AT TIME ZONE 'Asia/Bangkok')::date`);
    expect(v.n).toBeGreaterThan(0);
    await expect(page.locator('tbody tr').first()).toContainText('VOID_ORDER');
    const codes = await page.locator('tbody tr code').allTextContents();
    expect(codes.length).toBe(Math.min(500, v.n));
    expect(new Set(codes)).toEqual(new Set(['VOID_ORDER']));
    await expect(page.locator('body')).not.toContainText(/NaN|undefined|Invalid Date/);
  });

  test('the audit action filter offers every action that exists in the log (so the owner can find CREATE_PRODUCT, CREATE_STAFF, ...) @UX-12', async ({ page, db }) => {
    const { rows } = await db.query(`SELECT DISTINCT action FROM audit_logs WHERE acted_at::date = (NOW() AT TIME ZONE 'Asia/Bangkok')::date ORDER BY 1`);
    await page.goto('/admin/audit');
    await expect(page.getByLabel('กรองตามการกระทำ').locator('option').nth(1)).toBeAttached(); // the list is loaded from the log
    const offered = await page.getByLabel('กรองตามการกระทำ').locator('option').evaluateAll((os) => os.map((o) => o.value));
    const missing = rows.map((r) => r.action).filter((a) => !offered.includes(a));
    expect(missing, `actions in today's log that the filter cannot select: ${missing.join(', ')}`).toEqual([]);
  });

  test('the shop QR page shows a QR that encodes the customer registration link, and that link opens', async ({ page, request }) => {
    const QRCode = require('../../../web/node_modules/qrcode');
    await page.goto('/admin/qr');
    const img = page.getByRole('img', { name: 'QR Code สำหรับลูกค้าสแกนลงทะเบียนสมาชิก' });
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(100);
    const url = (await page.locator('div.break-all').textContent()).trim();
    expect(url).toBe(`${CUSTOMER_URL}/register.html`);
    // decode the picture: sample the centre of every module and compare with the QR matrix of the link
    const qr = QRCode.create(url);
    const n = qr.modules.size;
    const mism = await img.evaluate((i, { n, bits }) => {
      const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
      const g = c.getContext('2d'); g.drawImage(i, 0, 0);
      const cell = i.naturalWidth / (n + 2);
      let bad = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const px = g.getImageData(Math.floor((x + 1.5) * cell), Math.floor((y + 1.5) * cell), 1, 1).data;
        if ((px[0] < 128) !== Boolean(bits[y * n + x])) bad++;
      }
      return bad;
    }, { n, bits: Array.from(qr.modules.data) });
    expect(mism, 'modules of the picture that differ from the QR of the link').toBe(0);
    expect((await request.get(url)).status()).toBe(200);
    await expect(page.getByRole('button', { name: 'พิมพ์' })).toBeVisible();
  });
});
