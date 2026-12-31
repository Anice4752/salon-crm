// Task 8: the messy things real users do - double clicks, Refresh / Back in the middle of a form, closing a
// dialog with typed data, two tabs on the same bill, an expired login, a dropped connection, keyboard only.
// Staff-web cases carry @staff (projects staff-desktop / staff-tablet), customer-web cases carry @customer
// (customer-mobile / customer-desktop) - one file, two kinds of describe block, gated by the title tag.
//
// Everything is checked in the database, not only on screen. Customers created here start with NAME_PREFIX so
// leftovers (open sessions) are reaped by the next run; the shared role tokens in e2e/.auth are never touched:
// every token / offline case runs in its own browser context with its own freshly issued login.
import { test, expect } from '../fixtures.mjs';
import { installGuard } from '../fixtures.mjs';
import { STAFF } from '../lib/accounts.mjs';
import { bangkokToday } from '../lib/dates.mjs';
import { AUTH_KEY, apiRegister, freeSlot, signIn } from '../lib/customer.mjs';
import {
  NAME_PREFIX, cleanSession, ensureProduct, ensureStock, newCustomer, openTableFromUi, pickFreeTable, reapTestSessions, roleCtx, stockOf,
} from './frontdesk/helpers.mjs';

const STAFF_KEY = 'salon-crm-auth';
const SALE_PRODUCT = 'ทดสอบพฤติกรรม สินค้าขายหน้าร้าน';
const PO_PRODUCT = 'ทดสอบพฤติกรรม สินค้าสั่งซื้อ';
const SVC_HAIRCUT = 4;
const SVC = { cut: 4, dry: 8 };
const MINUTES = 75;
const OFFLINE_NOISE = /ERR_INTERNET_DISCONNECTED|Failed to load resource|Failed to fetch/; // Chrome logs every fetch that dies offline

// ---------------------------------------------------------------------------------------------- helpers

/** Open a session through the manager API (fast set-up). Returns { sessionId, table }. */
async function openSession(manager, db, customerId, { avoid = [], lines = [] } = {}) {
  const table = await pickFreeTable(db, { avoid });
  const res = await manager.post('/api/sessions', { data: { table_number: table, customer_id: customerId } });
  expect(res.status(), await res.text()).toBe(201);
  const sessionId = (await res.json()).session_id;
  for (const l of lines) {
    const r = l.service != null
      ? await manager.post(`/api/sessions/${sessionId}/services`, { data: { service_id: l.service } })
      : await manager.post(`/api/sessions/${sessionId}/products`, { data: { product_id: l.product, quantity: l.quantity ?? 1 } });
    expect(r.status(), await r.text()).toBe(201);
  }
  return { sessionId, table };
}

const count = async (db, sql, params) => Number((await db.query(sql, params)).rows[0].n);

/** a browser context with its own freshly issued login (never the shared role tokens) */
async function freshContext(browser, testInfo, store, { origin, key, session }) {
  const u = testInfo.project.use;
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: key, value: JSON.stringify(session) }] }] },
    baseURL: u.baseURL, viewport: u.viewport, locale: 'th-TH', timezoneId: 'Asia/Bangkok',
    hasTouch: u.hasTouch, isMobile: u.isMobile, deviceScaleFactor: u.deviceScaleFactor, userAgent: u.userAgent,
  });
  await installGuard(context, store);
  return { context, page: await context.newPage() };
}
async function staffLogin(anon, who = STAFF.staff) {
  const res = await anon.post('/api/auth/staff/login', { data: who });
  expect(res.status(), await res.text()).toBe(200);
  return res.json();
}

/** Press Tab until the focused element matches { sel, text? } (text = regex source on its text / aria-label). */
async function tabTo(page, { sel, text = null }, max = 120) {
  for (let i = 0; i <= max; i++) {
    const hit = await page.evaluate(({ sel, text }) => {
      const el = document.activeElement;
      if (!el || !el.matches(sel)) return false;
      return !text || new RegExp(text).test(`${el.textContent || ''} ${el.getAttribute('aria-label') || ''}`);
    }, { sel, text });
    if (hit) return i;
    await page.keyboard.press('Tab');
  }
  throw new Error(`keyboard: ${sel}${text ? ` /${text}/` : ''} not reached with Tab in ${max} presses`);
}

const apptCount = (db, customerId) => count(db, 'SELECT count(*)::int AS n FROM appointments WHERE customer_id=$1', [customerId]);

/** Staff Appointments page: open "+ เพิ่มนัด", pick the customer by phone, set a time. Returns the dialog. */
async function fillAppointmentForm(page, { phone, time = '19:00' }) {
  await page.goto('/appointments');
  await page.getByRole('button', { name: '+ เพิ่มนัด' }).click();
  const dialog = page.getByRole('dialog', { name: /^เพิ่มนัด/ });
  await dialog.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill(phone);
  await dialog.getByRole('button', { name: new RegExp(phone) }).click();
  await dialog.locator('input[type=time]').fill(time);
  return dialog;
}
async function cancelAppointments(manager, db, customerId) {
  const { rows } = await db.query(`SELECT appointment_id FROM appointments WHERE customer_id=$1 AND status IN ('PENDING','CONFIRMED')`, [customerId]);
  for (const r of rows) await manager.patch(`/api/appointments/${r.appointment_id}`, { data: { status: 'CANCELLED' } });
}

/** Customer web booking: services + date/time + auto table, up to the summary page. */
async function bookingToSummary(page, slot) {
  await page.goto('/booking.html');
  await expect(page.locator('.booking-service-card').first()).toBeVisible();
  await page.locator(`.booking-service-card[data-service-id="${SVC.cut}"]`).click();
  await page.locator(`.booking-service-card[data-service-id="${SVC.dry}"]`).click();
  await expect(page.locator('#booking-selection-count')).toContainText('2');
  await page.fill('#date', slot.date);
  await page.locator('#date').dispatchEvent('change');
  await expect(page.locator(`#time option[value="${slot.time}"]`)).toBeEnabled();
  await page.selectOption('#time', slot.time);
  await page.locator('.seat-auto').click();
  await page.locator('#booking-form button[type=submit]').click();
  await expect(page).toHaveURL(/booking-summary\.html/);
  await expect(page.locator('#confirm-booking')).toBeEnabled();
}

// ============================================================================================ STAFF WEB

test.describe('real behaviour: double clicks (front desk) @staff', () => {
  test.use({ role: 'staff' });
  const opened = [];
  test.afterAll(async ({ playwright }) => {
    if (!opened.length) return;
    const manager = await roleCtx(playwright, 'manager');
    for (const id of opened) await cleanSession(manager, id);
    await manager.dispose();
  });
  test.beforeEach(async ({ api, db }) => { await reapTestSessions(await api('manager'), db); });

  test('double-clicking "เปิด Session บริการ" opens exactly one session', async ({ page, db, api }) => {
    const c = await newCustomer(api, { label: 'dbl-open' });
    const table = await pickFreeTable(db);
    await page.goto('/tables');
    await page.getByRole('button', { name: new RegExp(`^${table}(?!\\d)`) }).click();
    const dialog = page.getByRole('dialog', { name: `โต๊ะ ${table}` });
    await dialog.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill(c.phone);
    await dialog.getByRole('button', { name: new RegExp(c.phone) }).click();
    await dialog.getByRole('button', { name: 'เปิด Session บริการ' }).dblclick();
    await page.waitForURL(/\/sessions\/\d+/);
    opened.push(Number(page.url().match(/\/sessions\/(\d+)/)[1]));
    await page.waitForTimeout(1000);
    expect(await count(db, 'SELECT count(*)::int AS n FROM service_sessions WHERE customer_id=$1', [c.customerId])).toBe(1);
  });

  test('double-clicking "บันทึกนัด" creates exactly one appointment', async ({ page, db, api }) => {
    const manager = await api('manager');
    const c = await newCustomer(api, { label: 'dbl-appt' });
    try {
      const dialog = await fillAppointmentForm(page, { phone: c.phone });
      await dialog.getByRole('button', { name: 'บันทึกนัด' }).dblclick();
      await expect(page.getByText('บันทึกนัดแล้ว')).toBeVisible();
      await page.waitForTimeout(1000);
      expect(await apptCount(db, c.customerId)).toBe(1);
    } finally { await cancelAppointments(manager, db, c.customerId); }
  });

  test('double-clicking "ยืนยันรับเงิน" in the checkout box creates one bill', async ({ page, db, api }) => {
    const manager = await api('manager');
    const c = await newCustomer(api, { label: 'dbl-pay' });
    const { sessionId } = await openSession(manager, db, c.customerId, { lines: [{ service: SVC_HAIRCUT }] });
    opened.push(sessionId);
    await page.goto(`/sessions/${sessionId}`);
    await page.getByRole('button', { name: /^เช็คบิล/ }).click();
    const dialog = page.getByRole('dialog', { name: 'เช็คบิล' });
    const pay = dialog.getByRole('button', { name: /^ยืนยันรับเงิน/ });
    await expect(pay).toBeEnabled();
    await pay.dblclick();
    await page.waitForURL(/\/receipt\/\d+/);
    await page.waitForTimeout(1000);
    expect(await count(db, `SELECT count(*)::int AS n FROM orders WHERE session_id=$1`, [sessionId])).toBe(1);
    expect(await count(db, `SELECT count(*)::int AS n FROM orders WHERE session_id=$1 AND status='COMPLETED'`, [sessionId])).toBe(1);
  });

  test('double-clicking "เพิ่มในบิล" (ขายสินค้าหน้าร้าน) adds one line and takes stock once', async ({ page, db, api }) => {
    const admin = await api('admin'); const manager = await api('manager');
    const productId = await ensureProduct(admin, db, { name: SALE_PRODUCT, price: 100, min: 1 });
    await ensureStock(manager, db, productId, 50);
    const c = await newCustomer(api, { label: 'dbl-sale' });
    const { sessionId } = await openSession(manager, db, c.customerId);
    opened.push(sessionId);
    const before = await stockOf(db, productId);
    await page.goto(`/sessions/${sessionId}`);
    await page.getByRole('button', { name: /ขายสินค้าหน้าร้าน/ }).click();
    const dialog = page.getByRole('dialog', { name: 'ขายสินค้าหน้าร้าน' });
    await dialog.locator('select').first().selectOption(String(productId));
    await dialog.getByRole('button', { name: 'เพิ่มในบิล' }).dblclick();
    await expect(dialog).toBeHidden();      // saved (slow remote DB: wait for the real finish, then give a 2nd request time to show up)
    await page.waitForTimeout(1000);
    expect(await count(db, `SELECT coalesce(sum(d.quantity),0)::int AS n FROM order_details d JOIN orders o USING (order_id) WHERE o.session_id=$1 AND d.product_id=$2`, [sessionId, productId])).toBe(1);
    expect(await stockOf(db, productId)).toBe(before - 1);
  });

  test('double-clicking "บันทึก" in the stock adjust box adds the amount once', async ({ page, db, api }) => {
    const admin = await api('admin'); const manager = await api('manager');
    const productId = await ensureProduct(admin, db, { name: SALE_PRODUCT, price: 100, min: 1 });
    await ensureStock(manager, db, productId, 10);
    const before = await stockOf(db, productId);
    const logsBefore = await count(db, `SELECT count(*)::int AS n FROM inventory_logs WHERE product_id=$1`, [productId]); // logs are immutable: count the new ones
    await page.goto('/stock');
    await page.getByRole('textbox', { name: 'ค้นหาสินค้า' }).fill(SALE_PRODUCT);
    await page.getByRole('row', { name: new RegExp(SALE_PRODUCT) }).getByRole('button', { name: 'รับเข้า/ปรับ' }).click();
    const dialog = page.getByRole('dialog', { name: /^ปรับสต๊อก/ });
    await dialog.locator('input[type=number]').fill('5');
    await dialog.getByRole('textbox').fill('e2e ดับเบิลคลิก');
    await dialog.getByRole('button', { name: 'บันทึก', exact: true }).dblclick();
    await expect(dialog).toBeHidden();
    await page.waitForTimeout(1000);
    expect(await stockOf(db, productId)).toBe(before + 5);
    expect(await count(db, `SELECT count(*)::int AS n FROM inventory_logs WHERE product_id=$1`, [productId])).toBe(logsBefore + 1);
  });
});

test.describe('real behaviour: double clicks (manager) @staff', () => {
  test.use({ role: 'manager' });

  test('double-clicking "บันทึก PO" creates one purchase order; double-clicking "ยืนยันรับเข้าสต๊อก" receives it once', async ({ page, db, api }) => {
    const admin = await api('admin'); const manager = await api('manager');
    const productId = await ensureProduct(admin, db, { name: PO_PRODUCT, price: 50, min: 1 });
    await db.query(`UPDATE products SET pack_unit=NULL, pack_size=1 WHERE product_id=$1`, [productId]);
    const stockBefore = await stockOf(db, productId);
    const poIdsBefore = (await db.query('SELECT po_id FROM purchase_order_details WHERE product_id=$1', [productId])).rows.map((r) => r.po_id);

    await page.goto('/purchase-orders');
    await page.getByRole('button', { name: '+ สร้าง PO' }).click();
    const dialog = page.getByRole('dialog', { name: 'สร้างใบสั่งซื้อ' });
    await dialog.getByRole('button', { name: '+ เพิ่มรายการ' }).click();
    await dialog.getByLabel('สินค้ารายการที่ 1', { exact: true }).selectOption(String(productId));
    await dialog.getByLabel('หน่วยรายการที่ 1', { exact: true }).selectOption('BASE');
    await dialog.getByLabel('จำนวนรายการที่ 1', { exact: true }).fill('4');
    await dialog.getByLabel('ราคาต่อหน่วยรายการที่ 1', { exact: true }).fill('9');
    await dialog.getByRole('button', { name: 'บันทึก PO' }).dblclick();
    await expect(dialog).toBeHidden();
    await page.waitForTimeout(1000);
    const pos = (await db.query('SELECT DISTINCT po_id FROM purchase_order_details WHERE product_id=$1', [productId])).rows.map((r) => r.po_id).filter((id) => !poIdsBefore.includes(id));
    expect(pos, 'new purchase orders for the product').toHaveLength(1);
    const poId = pos[0];
    expect(await count(db, 'SELECT count(*)::int AS n FROM purchase_order_details WHERE po_id=$1', [poId])).toBe(1);

    const { rows: [po] } = await db.query('SELECT po_number FROM purchase_orders WHERE po_id=$1', [poId]);
    const card = page.locator('div.card').filter({ has: page.locator('b', { hasText: po.po_number }) });
    await card.getByRole('link', { name: 'สแกนรับของ' }).click();
    await page.getByLabel(/พิมพ์ชื่อ หรือเลข/).fill(PO_PRODUCT); await page.keyboard.press('Enter');
    await page.getByLabel(`จำนวน ${PO_PRODUCT}`).fill('4');
    await page.getByRole('button', { name: 'ตรวจก่อนรับเข้า' }).click();
    await page.getByRole('button', { name: 'ยืนยันรับเข้าสต๊อก' }).dblclick();
    await expect(page.getByRole('heading', { name: 'รับของเข้าสต๊อกแล้ว' })).toBeVisible();
    await page.waitForTimeout(1000);
    expect(await stockOf(db, productId)).toBe(stockBefore + 4);
    expect(await count(db, `SELECT count(*)::int AS n FROM inventory_logs WHERE po_id=$1 AND product_id=$2`, [poId, productId])).toBe(1);
  });
});

test.describe('real behaviour: Refresh and Back (staff) @staff', () => {
  test.use({ role: 'staff' });
  const opened = [];
  test.afterAll(async ({ playwright }) => {
    if (!opened.length) return;
    const manager = await roleCtx(playwright, 'manager');
    for (const id of opened) await cleanSession(manager, id);
    await manager.dispose();
  });
  test.beforeEach(async ({ api, db }) => { await reapTestSessions(await api('manager'), db); });

  test('Refresh in the middle of the checkout box: the bill is still open, nothing duplicated, and paying afterwards makes one bill', async ({ page, db, api }) => {
    const manager = await api('manager');
    const c = await newCustomer(api, { label: 'refresh-pay' });
    const { sessionId } = await openSession(manager, db, c.customerId, { lines: [{ service: SVC_HAIRCUT }] });
    opened.push(sessionId);
    await page.goto(`/sessions/${sessionId}`);
    await page.getByRole('button', { name: /^เช็คบิล/ }).click();
    await expect(page.getByRole('dialog', { name: 'เช็คบิล' }).getByRole('button', { name: /^ยืนยันรับเงิน/ })).toBeEnabled();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(c.name);
    await expect(page.getByRole('button', { name: /^เช็คบิล/ })).toBeEnabled();   // usable again
    expect(await count(db, `SELECT count(*)::int AS n FROM orders WHERE session_id=$1 AND status='COMPLETED'`, [sessionId])).toBe(0);
    const lines = await count(db, `SELECT count(*)::int AS n FROM order_details d JOIN orders o USING (order_id) WHERE o.session_id=$1`, [sessionId]);
    expect(lines).toBe(1);
    await page.getByRole('button', { name: /^เช็คบิล/ }).click();
    await page.getByRole('dialog', { name: 'เช็คบิล' }).getByRole('button', { name: /^ยืนยันรับเงิน/ }).click();
    await page.waitForURL(/\/receipt\/\d+/);
    expect(await count(db, `SELECT count(*)::int AS n FROM orders WHERE session_id=$1 AND status='COMPLETED'`, [sessionId])).toBe(1);
  });

  test('Refresh in the middle of the appointment form: page usable, no appointment created, saving afterwards makes exactly one', async ({ page, db, api }) => {
    const manager = await api('manager');
    const c = await newCustomer(api, { label: 'refresh-appt' });
    try {
      await fillAppointmentForm(page, { phone: c.phone });
      await page.reload();
      await expect(page.getByRole('heading', { name: 'คิวนัดหมาย' })).toBeVisible();
      expect(await apptCount(db, c.customerId)).toBe(0);
      const dialog = await fillAppointmentForm(page, { phone: c.phone });
      await dialog.getByRole('button', { name: 'บันทึกนัด' }).click();
      await expect(page.getByText('บันทึกนัดแล้ว')).toBeVisible();
      expect(await apptCount(db, c.customerId)).toBe(1);
    } finally { await cancelAppointments(manager, db, c.customerId); }
  });

  test('the browser Back button with a filled-in dialog open asks first (or keeps the dialog), it does not drop the typed data silently @UX-13', async ({ page, db, api }) => {
    const c = await newCustomer(api, { label: 'back-appt' });
    await page.goto('/tables');
    await page.locator('a[href="/appointments"]').first().click();   // in-app navigation, so Back is a real history step
    await expect(page.getByRole('heading', { name: 'คิวนัดหมาย' })).toBeVisible();
    const dialog = page.getByRole('dialog', { name: /^เพิ่มนัด/ });
    await page.getByRole('button', { name: '+ เพิ่มนัด' }).click();
    await dialog.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill(c.phone);
    await dialog.getByRole('button', { name: new RegExp(c.phone) }).click();
    await dialog.locator('input[type=time]').fill('18:30');
    await page.goBack();
    await page.waitForTimeout(400);
    // acceptable: still on the same page with the dialog (or a "discard?" question) in front of the user
    const stillThere = await page.getByRole('dialog').count();
    expect(stillThere, `after Back the page is ${page.url()} and the half-filled dialog is gone without any question`).toBeGreaterThan(0);
  });
});

// Each page that has a form dialog: closing it with typed data must ask first (Modal dirty), for Esc, a click on the
// backdrop and the ✕ button; "กลับไปกรอกต่อ" must keep the typed data; "ปิดและทิ้งข้อมูล" must close.
const DIRTY_CASES = [
  { id: 'tables', role: 'staff', title: /^โต๊ะ / , open: async (page, ctx) => { await page.goto('/tables'); await page.getByRole('button', { name: new RegExp(`^${ctx.table}(?!\\d)`) }).click(); },
    dirty: async (d) => { await d.getByRole('button', { name: '+ ลูกค้าใหม่' }).click(); await d.getByLabel('ชื่อ-นามสกุล').fill('คุณเอ ทดสอบพิมพ์ค้าง'); }, keep: (d) => d.getByLabel('ชื่อ-นามสกุล') },
  { id: 'appointments', role: 'staff', title: /^เพิ่มนัด/, open: async (page) => { await page.goto('/appointments'); await page.getByRole('button', { name: '+ เพิ่มนัด' }).click(); },
    dirty: async (d) => { await d.locator('input[type=time]').fill('17:15'); }, keep: (d) => d.locator('input[type=time]') },
  { id: 'customer-edit', role: 'staff', title: 'แก้ไขข้อมูลลูกค้า', open: async (page, ctx) => { await page.goto(`/customers/${ctx.customerId}`); await page.getByRole('button', { name: 'แก้ไขข้อมูล' }).click(); },
    dirty: async (d) => { await d.getByRole('textbox', { name: 'บันทึกส่วนตัว' }).fill('ลูกค้าชอบน้ำยาอ่อน'); }, keep: (d) => d.getByRole('textbox', { name: 'บันทึกส่วนตัว' }) },
  { id: 'stock-adjust', tag: '@UX-14', role: 'staff', title: /^ปรับสต๊อก/, open: async (page) => { await page.goto('/stock'); await page.getByRole('button', { name: 'รับเข้า/ปรับ' }).first().click(); },
    dirty: async (d) => { await d.locator('input[type=number]').fill('12'); await d.getByRole('textbox').fill('ขวดแตก'); }, keep: (d) => d.getByRole('textbox') },
  { id: 'purchase-order', tag: '@UX-14', role: 'manager', title: 'สร้างใบสั่งซื้อ', open: async (page) => { await page.goto('/purchase-orders'); await page.getByRole('button', { name: '+ สร้าง PO' }).click(); },
    dirty: async (d) => { await d.getByRole('button', { name: '+ เพิ่มรายการ' }).click(); await d.getByLabel('จำนวนรายการที่ 1', { exact: true }).fill('7'); }, keep: (d) => d.getByLabel('จำนวนรายการที่ 1', { exact: true }) },
  { id: 'promotions', role: 'manager', title: 'สร้างโปรโมชัน', open: async (page) => { await page.goto('/promotions'); await page.getByRole('button', { name: '+ สร้างโปรโมชัน' }).click(); },
    dirty: async (d) => { await d.getByRole('textbox', { name: 'ชื่อโปรโมชัน' }).fill('โปรทดสอบ'); }, keep: (d) => d.getByRole('textbox', { name: 'ชื่อโปรโมชัน' }) },
  { id: 'admin-products', role: 'admin', title: 'เพิ่มสินค้า', open: async (page) => { await page.goto('/admin/products'); await page.getByRole('button', { name: '+ เพิ่มสินค้า' }).click(); },
    dirty: async (d) => { await d.locator('input.input').first().fill('สินค้าทดสอบพิมพ์ค้าง'); }, keep: (d) => d.locator('input.input').first() },
  { id: 'admin-services', role: 'admin', title: 'บริการ', open: async (page) => { await page.goto('/admin/services'); await page.getByRole('button', { name: '+ เพิ่มบริการ' }).click(); },
    dirty: async (d) => { await d.getByRole('textbox', { name: 'ชื่อบริการ' }).fill('บริการทดสอบพิมพ์ค้าง'); }, keep: (d) => d.getByRole('textbox', { name: 'ชื่อบริการ' }) },
  { id: 'admin-staff', role: 'admin', title: 'เพิ่มพนักงาน', open: async (page) => { await page.goto('/admin/staff'); await page.getByRole('button', { name: '+ เพิ่มพนักงาน' }).click(); },
    dirty: async (d) => { await d.locator('input.input').first().fill('พนักงานทดสอบพิมพ์ค้าง'); }, keep: (d) => d.locator('input.input').first() },
  { id: 'admin-packages', role: 'admin', title: 'เพิ่มแพ็กเกจ', open: async (page) => { await page.goto('/admin/vouchers'); await page.getByRole('button', { name: '+ เพิ่มแพ็กเกจ' }).click(); },
    dirty: async (d) => { await d.locator('input.input').first().fill('แพ็กเกจทดสอบพิมพ์ค้าง'); }, keep: (d) => d.locator('input.input').first() },
  { id: 'admin-presets', role: 'admin', title: 'สร้าง Preset', open: async (page) => { await page.goto('/admin/presets'); await page.getByRole('button', { name: '+ สร้าง Preset' }).click(); },
    dirty: async (d) => { await d.getByRole('textbox', { name: 'ชื่อ Preset' }).fill('Preset ทดสอบพิมพ์ค้าง'); }, keep: (d) => d.getByRole('textbox', { name: 'ชื่อ Preset' }) },
  { id: 'admin-tables', role: 'admin', title: /^แก้ไขโต๊ะ/, open: async (page) => { await page.goto('/admin/tables'); await page.getByRole('button', { name: /^แก้ไขโต๊ะ/ }).first().click(); },
    dirty: async (d) => { await d.locator('input.input').first().fill('เตียงทดสอบพิมพ์ค้าง'); }, keep: (d) => d.locator('input.input').first() },
];
const CLOSERS = {
  'Esc': async (page) => { await page.keyboard.press('Escape'); },
  'click on the backdrop': async (page) => { await page.mouse.click(4, 4); },
  '✕ button': async (page, dialog) => { await dialog.getByRole('button', { name: 'ปิด', exact: true }).click(); },
};

for (const c of DIRTY_CASES) {
  test.describe(`real behaviour: closing a filled-in dialog (${c.id}) @staff`, () => {
    test.use({ role: c.role });
    test(`${c.id}: Esc / backdrop / ✕ ask before throwing away typed data; "กลับไปกรอกต่อ" keeps it${c.tag ? ` ${c.tag}` : ''}`, async ({ page, db, api }) => {
      const ctx = {};
      if (c.id === 'tables') ctx.table = await pickFreeTable(db);
      if (c.id === 'customer-edit') ctx.customerId = (await newCustomer(api, { label: 'dirty-edit' })).customerId;
      const dialogOf = () => page.getByRole('dialog', { name: c.title });
      const problems = [];
      for (const [closerName, closer] of Object.entries(CLOSERS)) {
        await c.open(page, ctx);
        const dialog = dialogOf();
        await expect(dialog).toBeVisible();
        await c.dirty(dialog);
        const typed = await c.keep(dialog).inputValue();
        await closer(page, dialog);
        const ask = page.getByRole('dialog', { name: 'ปิดโดยไม่บันทึก?' });
        if (!(await ask.isVisible().catch(() => false))) {
          await page.waitForTimeout(300);
          if (!(await ask.isVisible().catch(() => false))) { problems.push(`${closerName}: closed without asking (dialog still open: ${await dialog.isVisible().catch(() => false)})`); continue; }
        }
        await ask.getByRole('button', { name: 'กลับไปกรอกต่อ' }).click();
        if (!(await dialog.isVisible()) || (await c.keep(dialog).inputValue()) !== typed) { problems.push(`${closerName}: "กลับไปกรอกต่อ" did not keep the typed data`); continue; }
        await closer(page, dialog);
        await ask.getByRole('button', { name: 'ปิดและทิ้งข้อมูล' }).click();
        if (await dialog.isVisible().catch(() => false)) problems.push(`${closerName}: "ปิดและทิ้งข้อมูล" did not close the dialog`);
        // closing steps back over the guard's history entry; a goto in that same instant would be aborted by it
        await page.waitForFunction(() => !window.history.state?.leaveGuard);
      }
      expect(problems, problems.join('\n')).toEqual([]);
    });
  });
}

test.describe('real behaviour: two tabs on one bill @staff', () => {
  test.use({ role: 'staff' });
  test('tab B still shows the bill that tab A just paid: adding a product / paying again says clearly that the bill is closed and changes nothing', async ({ context, page, db, api, guard }) => {
    guard.allow(/status of 400/); // the closed bill refuses the stale add-line / checkout with 400 on purpose
    const admin = await api('admin'); const manager = await api('manager');
    const productId = await ensureProduct(admin, db, { name: SALE_PRODUCT, price: 100, min: 1 });
    await ensureStock(manager, db, productId, 20);
    await reapTestSessions(manager, db);
    const c = await newCustomer(api, { label: 'two-tabs' });
    const { sessionId } = await openSession(manager, db, c.customerId, { lines: [{ service: SVC_HAIRCUT }] });
    const tabB = await context.newPage();
    await tabB.goto(`/sessions/${sessionId}`);
    await expect(tabB.getByRole('button', { name: /^เช็คบิล/ })).toBeEnabled();

    await page.goto(`/sessions/${sessionId}`);
    await page.getByRole('button', { name: /^เช็คบิล/ }).click();
    await page.getByRole('dialog', { name: 'เช็คบิล' }).getByRole('button', { name: /^ยืนยันรับเงิน/ }).click();
    await page.waitForURL(/\/receipt\/\d+/);
    const linesBefore = await count(db, `SELECT count(*)::int AS n FROM order_details d JOIN orders o USING (order_id) WHERE o.session_id=$1`, [sessionId]);
    const stockBefore = await stockOf(db, productId);

    // tab B (stale): add a product
    await tabB.getByRole('button', { name: /ขายสินค้าหน้าร้าน/ }).click();
    const dialog = tabB.getByRole('dialog', { name: 'ขายสินค้าหน้าร้าน' });
    await dialog.locator('select').first().selectOption(String(productId));
    await dialog.getByRole('button', { name: 'เพิ่มในบิล' }).click();
    await tabB.waitForTimeout(800);
    expect(await count(db, `SELECT count(*)::int AS n FROM order_details d JOIN orders o USING (order_id) WHERE o.session_id=$1`, [sessionId])).toBe(linesBefore);
    expect(await stockOf(db, productId)).toBe(stockBefore);
    // the user must be told in words (not a blank / vanished dialog, not a raw code)
    const msg = await dialog.getByRole('alert').textContent().catch(() => null);
    expect(msg, 'an error message must be visible in the dialog').toBeTruthy();
    expect(msg).toMatch(/[ก-๙]/);
    expect(msg).toMatch(/ปิด|เสร็จ|จบ|ชำระ|ไม่อยู่ในสถานะ|Session/);   // says the bill/session is closed

    // tab B (stale): press checkout again -> no second bill
    await tabB.keyboard.press('Escape');
    await tabB.getByRole('button', { name: 'ปิดและทิ้งข้อมูล' }).click(); // a product was chosen, so it asks first
    await tabB.getByRole('button', { name: /^เช็คบิล/ }).click();
    await tabB.getByRole('dialog', { name: 'เช็คบิล' }).getByRole('button', { name: /^ยืนยันรับเงิน/ }).click().catch(() => {});
    await tabB.waitForTimeout(800);
    expect(await count(db, `SELECT count(*)::int AS n FROM orders WHERE session_id=$1`, [sessionId])).toBe(1);
  });
});

test.describe('real behaviour: expired login and lost connection (staff) @staff', () => {
  // own login per test (fresh refresh token): the shared role tokens in e2e/.auth are never touched
  async function ownStaffPage(browser, testInfo, store, api) {
    const session = await staffLogin(await api('anon'));
    const { context, page } = await freshContext(browser, testInfo, store, { origin: testInfo.project.use.baseURL, key: STAFF_KEY, session });
    return { context, page, session };
  }

  test('access token expired but refresh token still valid: pressing save renews it silently and the appointment is saved once', async ({ browser, db, api, guard, _guardStore }, testInfo) => {
    guard.allow(/status of 401/); // the expired token is answered 401 on purpose before the app renews it
    const manager = await api('manager');
    const c = await newCustomer(api, { label: 'tok-refresh' });
    const { context, page } = await ownStaffPage(browser, testInfo, _guardStore, api);
    try {
      const dialog = await fillAppointmentForm(page, { phone: c.phone });
      await page.evaluate((k) => { const a = JSON.parse(localStorage.getItem(k)); a.accessToken = 'expired.token.value'; localStorage.setItem(k, JSON.stringify(a)); }, STAFF_KEY);
      await dialog.getByRole('button', { name: 'บันทึกนัด' }).click();
      await expect(page.getByText('บันทึกนัดแล้ว')).toBeVisible();
      expect(await apptCount(db, c.customerId)).toBe(1);
      expect(page.url()).not.toMatch(/\/login/);
    } finally { await cancelAppointments(manager, db, c.customerId); await context.close(); }
  });

  test('login fully expired (refresh token refused too): pressing save sends the user to login WITH a message, and typed data is not lost silently @UX-15', async ({ browser, db, api, guard, _guardStore }, testInfo) => {
    guard.allow(/status of 401/);
    const manager = await api('manager');
    const c = await newCustomer(api, { label: 'tok-dead' });
    const { context, page } = await ownStaffPage(browser, testInfo, _guardStore, api);
    try {
      const dialog = await fillAppointmentForm(page, { phone: c.phone, time: '18:45' });
      await page.evaluate((k) => { const a = JSON.parse(localStorage.getItem(k)); a.accessToken = 'expired.token.value'; a.refreshToken = 'revoked-refresh-token-value'; localStorage.setItem(k, JSON.stringify(a)); }, STAFF_KEY);
      await dialog.getByRole('button', { name: 'บันทึกนัด' }).click();
      await page.waitForTimeout(1500);
      expect(await apptCount(db, c.customerId)).toBe(0);
      const onLogin = /\/login/.test(page.url());
      const body = await page.locator('body').innerText();
      const toldWhy = /หมดอายุ|เข้าสู่ระบบใหม่|เข้าสู่ระบบอีกครั้ง|session/i.test(body.replace(/เข้าสู่ระบบ Dashboard|เข้าสู่ระบบ$/gm, ''));
      // either the user stays in the form with a clear message (data kept), or lands on login and is told why
      expect.soft(toldWhy, `after the login expired the page is ${page.url()} and shows no explanation (onLogin=${onLogin})`).toBe(true);
      // data kept: still in the form with the typed time, or (if sent to login) the form is gone = data lost
      const stillInForm = await page.getByRole('dialog', { name: /^เพิ่มนัด/ }).isVisible().catch(() => false);
      expect.soft(stillInForm, 'the half-filled appointment form was thrown away without a word when the login expired').toBe(true);
    } finally { await cancelAppointments(manager, db, c.customerId); await context.close(); }
  });

  test('connection lost while pressing save: a clear Thai message appears, the button is not stuck on "กำลังบันทึก…", and saving works again once back online', async ({ browser, db, api, guard, _guardStore }, testInfo) => {
    guard.allow(OFFLINE_NOISE); // Chrome reports every fetch that dies offline as console.error
    const manager = await api('manager');
    const c = await newCustomer(api, { label: 'offline' });
    const { context, page } = await ownStaffPage(browser, testInfo, _guardStore, api);
    try {
      const dialog = await fillAppointmentForm(page, { phone: c.phone });
      await context.setOffline(true);
      const save = dialog.getByRole('button', { name: /บันทึกนัด|กำลังบันทึก/ });
      await save.click();
      await expect(dialog.getByRole('alert')).toContainText('เชื่อมต่อ', { timeout: 8_000 });
      await expect(dialog.getByRole('button', { name: 'บันทึกนัด' })).toBeEnabled();      // not left spinning
      expect(await apptCount(db, c.customerId)).toBe(0);
      await context.setOffline(false);
      await dialog.getByRole('button', { name: 'บันทึกนัด' }).click();
      await expect(page.getByText('บันทึกนัดแล้ว')).toBeVisible();
      expect(await apptCount(db, c.customerId)).toBe(1);
    } finally { await context.setOffline(false).catch(() => {}); await cancelAppointments(manager, db, c.customerId); await context.close(); }
  });

  test('connection lost while paying: message shown, no bill made, paying works after reconnecting (one bill)', async ({ browser, db, api, guard, _guardStore }, testInfo) => {
    guard.allow(OFFLINE_NOISE);
    const manager = await api('manager');
    await reapTestSessions(manager, db);
    const c = await newCustomer(api, { label: 'offline-pay' });
    const { sessionId } = await openSession(manager, db, c.customerId, { lines: [{ service: SVC_HAIRCUT }] });
    const { context, page } = await ownStaffPage(browser, testInfo, _guardStore, api);
    try {
      await page.goto(`/sessions/${sessionId}`);
      await page.getByRole('button', { name: /^เช็คบิล/ }).click();
      const dialog = page.getByRole('dialog', { name: 'เช็คบิล' });
      await expect(dialog.getByRole('button', { name: /^ยืนยันรับเงิน/ })).toBeEnabled();
      await context.setOffline(true);
      await dialog.getByRole('button', { name: /^ยืนยันรับเงิน/ }).click();
      await expect(dialog.getByRole('alert')).toContainText('เชื่อมต่อ', { timeout: 8_000 });
      await expect(dialog.getByRole('button', { name: /^ยืนยันรับเงิน/ })).toBeEnabled();
      expect(await count(db, `SELECT count(*)::int AS n FROM orders WHERE session_id=$1 AND status='COMPLETED'`, [sessionId])).toBe(0);
      await context.setOffline(false);
      await dialog.getByRole('button', { name: /^ยืนยันรับเงิน/ }).click();
      await page.waitForURL(/\/receipt\/\d+/);
      expect(await count(db, `SELECT count(*)::int AS n FROM orders WHERE session_id=$1 AND status='COMPLETED'`, [sessionId])).toBe(1);
    } finally { await context.setOffline(false).catch(() => {}); await cleanSession(manager, sessionId); await context.close(); }
  });
});

test.describe('real behaviour: keyboard only (staff) @staff', () => {
  test.use({ role: 'staff' });
  test('open a table for a customer with Tab / Enter only (no mouse)', async ({ page, db, api }) => {
    const manager = await api('manager');
    await reapTestSessions(manager, db);
    const c = await newCustomer(api, { label: 'kbd-open' });
    const table = await pickFreeTable(db);
    await page.goto('/tables');
    await expect(page.getByRole('button', { name: new RegExp(`^${table}(?!\\d)`) })).toBeVisible();
    await page.locator('body').click({ position: { x: 1, y: 1 } }).catch(() => {});   // reset focus only; not part of the flow
    await page.evaluate(() => document.activeElement?.blur?.());
    await tabTo(page, { sel: 'button', text: `^\\s*${table}(?!\\d)` }, 150);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: `โต๊ะ ${table}` })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'ค้นหาลูกค้า' })).toBeFocused();        // focus lands on the search box
    await page.keyboard.type(c.phone);
    await expect(page.getByRole('button', { name: new RegExp(c.phone) })).toBeVisible();
    await tabTo(page, { sel: 'button', text: c.phone }, 20);
    await page.keyboard.press('Enter');
    await tabTo(page, { sel: 'button', text: 'เปิด Session บริการ' }, 20);
    await page.keyboard.press('Enter');
    await page.waitForURL(/\/sessions\/\d+/);
    const sessionId = Number(page.url().match(/\/sessions\/(\d+)/)[1]);
    try {
      expect(await count(db, 'SELECT count(*)::int AS n FROM service_sessions WHERE customer_id=$1 AND table_number=$2', [c.customerId, table])).toBe(1);
    } finally { await cleanSession(manager, sessionId); }
  });
});

// ======================================================================================== CUSTOMER WEB

test.describe('real behaviour: customer booking @customer', () => {
  const made = [];
  // free the slots again after every test so repeated runs never run out of bookable times
  test.afterEach(async ({ db, api }) => {
    const manager = await api('manager');
    for (const id of made.splice(0)) await cancelAppointments(manager, db, id);
  });
  async function newBooking(db, api) {
    const slot = await freeSlot(db, { minutes: MINUTES });
    const me = await apiRegister(await api('anon'));
    made.push(me.customerId);
    return { slot, me };
  }

  test('double-clicking "ยืนยันการจอง" sends one booking', async ({ page, db, api }) => {
    const { slot, me } = await newBooking(db, api);
    await signIn(page, me.session);
    await bookingToSummary(page, slot);
    await page.locator('#confirm-booking').dblclick();
    await expect(page.locator('#confirmation-reference')).toContainText('เลขนัด #');
    await page.waitForTimeout(1000);
    expect(await apptCount(db, me.customerId)).toBe(1);
  });

  test('Refresh on the booking form keeps what was chosen; Refresh on the summary keeps the request; Refresh after sending does not send a second one', async ({ page, db, api }) => {
    const { slot, me } = await newBooking(db, api);
    await signIn(page, me.session);
    await page.goto('/booking.html');
    await expect(page.locator('.booking-service-card').first()).toBeVisible();
    await page.locator(`.booking-service-card[data-service-id="${SVC.cut}"]`).click();
    await page.fill('#date', slot.date);
    await page.locator('#date').dispatchEvent('change');
    await expect(page.locator(`#time option[value="${slot.time}"]`)).toBeEnabled();
    await page.selectOption('#time', slot.time);
    await page.reload();
    await expect(page.locator('#booking-selection-count')).toContainText('1');
    await expect(page.locator('#date')).toHaveValue(slot.date);
    await expect(page.locator('#time')).toHaveValue(slot.time);
    await page.locator('.seat-auto').click();
    await page.locator('#booking-form button[type=submit]').click();
    await expect(page).toHaveURL(/booking-summary\.html/);
    await page.reload();
    await expect(page.locator('#confirm-booking')).toBeVisible();
    await expect(page.locator('#booking-time')).toContainText(slot.time);
    await page.locator('#confirm-booking').click();
    await expect(page.locator('#confirmation-reference')).toContainText('เลขนัด #');
    await page.reload();
    await expect(page.locator('#confirm-booking')).toBeHidden();       // nothing left to send again
    await page.waitForTimeout(400);
    expect(await apptCount(db, me.customerId)).toBe(1);
  });

  test('access token expired but refresh token valid: confirming renews it silently and sends one booking', async ({ browser, db, api, guard, _guardStore }, testInfo) => {
    guard.allow(/status of 401/);
    const { slot, me } = await newBooking(db, api);
    const { context, page } = await freshContext(browser, testInfo, _guardStore, { origin: testInfo.project.use.baseURL, key: AUTH_KEY, session: me.session });
    try {
      await bookingToSummary(page, slot);
      await page.evaluate((k) => { const a = JSON.parse(localStorage.getItem(k)); a.accessToken = 'expired.token.value'; localStorage.setItem(k, JSON.stringify(a)); }, AUTH_KEY);
      await page.locator('#confirm-booking').click();
      await expect(page.locator('#confirmation-reference')).toContainText('เลขนัด #');
      expect(await apptCount(db, me.customerId)).toBe(1);
    } finally { await context.close(); }
  });

  test('login fully expired: confirming sends the customer to login (told why) and the booking request is still there after logging in @UX-16', async ({ browser, db, api, guard, _guardStore }, testInfo) => {
    guard.allow(/status of 401/);
    const { slot, me } = await newBooking(db, api);
    const { context, page } = await freshContext(browser, testInfo, _guardStore, { origin: testInfo.project.use.baseURL, key: AUTH_KEY, session: me.session });
    try {
      await bookingToSummary(page, slot);
      await page.evaluate((k) => { const a = JSON.parse(localStorage.getItem(k)); a.accessToken = 'expired.token.value'; a.refreshToken = 'revoked-refresh-token-value'; localStorage.setItem(k, JSON.stringify(a)); }, AUTH_KEY);
      await page.locator('#confirm-booking').click();
      await page.waitForURL(/login\.html/);
      expect(page.url()).toContain('next=booking-summary.html');
      const body = await page.locator('body').innerText();
      expect.soft(/หมดอายุ|เข้าสู่ระบบอีกครั้ง|เข้าสู่ระบบใหม่/.test(body), 'login page after an expired session says nothing about why the customer was sent here').toBe(true);
      expect(await apptCount(db, me.customerId)).toBe(0);
      // log back in: lands on the summary with the same request, and sending it works
      await page.fill('#login-identifier', me.phone);
      await page.fill('#login-password', me.password);
      await page.locator('button.auth-button[type=submit]').click();
      await page.waitForURL(/booking-summary\.html/);
      await expect(page.locator('#booking-time')).toContainText(slot.time);
      await page.locator('#confirm-booking').click();
      await expect(page.locator('#confirmation-reference')).toContainText('เลขนัด #');
      expect(await apptCount(db, me.customerId)).toBe(1);
    } finally { await context.close(); }
  });

  test('connection lost while confirming: a clear message, the button comes back, and confirming after reconnecting sends exactly one booking', async ({ browser, db, api, guard, _guardStore }, testInfo) => {
    guard.allow(OFFLINE_NOISE);
    const { slot, me } = await newBooking(db, api);
    const { context, page } = await freshContext(browser, testInfo, _guardStore, { origin: testInfo.project.use.baseURL, key: AUTH_KEY, session: me.session });
    try {
      await bookingToSummary(page, slot);
      await context.setOffline(true);
      await page.locator('#confirm-booking').click();
      await expect(page.locator('#confirmation-error')).toBeVisible({ timeout: 8_000 });
      await expect(page.locator('#confirmation-error')).toContainText('เชื่อมต่อ');
      await expect(page.locator('#confirm-booking')).toBeEnabled();
      expect(await apptCount(db, me.customerId)).toBe(0);
      await context.setOffline(false);
      await page.locator('#confirm-booking').click();
      await expect(page.locator('#confirmation-reference')).toContainText('เลขนัด #');
      expect(await apptCount(db, me.customerId)).toBe(1);
    } finally { await context.setOffline(false).catch(() => {}); await context.close(); }
  });

  test('keyboard only (Tab / Space / Enter): choose services, time and table, review and confirm a booking', async ({ page, db, api }) => {
    const { slot, me } = await newBooking(db, api);
    await signIn(page, me.session);
    await page.goto('/booking.html');
    await expect(page.locator('.booking-service-card').first()).toBeVisible();
    await page.evaluate(() => document.activeElement?.blur?.());
    for (const id of [SVC.cut, SVC.dry]) {
      await tabTo(page, { sel: `.booking-service-card[data-service-id="${id}"] input` }, 200);
      await page.keyboard.press('Space');
    }
    await expect(page.locator('#booking-selection-count')).toContainText('2');
    await tabTo(page, { sel: '#date' }, 200);                       // reachable; the value itself is set with fill (typing into a Thai-locale date field is browser specific)
    await page.fill('#date', slot.date);
    await page.locator('#date').dispatchEvent('change');
    await tabTo(page, { sel: '#time' }, 10);
    await expect(page.locator(`#time option[value="${slot.time}"]`)).toBeEnabled();
    await page.selectOption('#time', slot.time);
    await expect(page.locator('.seat-auto')).toBeEnabled();   // the picker re-renders after the time changes (focus can fall back to the page top)
    await tabTo(page, { sel: '.seat-auto' }, 200);
    await page.keyboard.press('Enter');
    await expect(page.locator('.seat-auto')).toHaveAttribute('aria-pressed', 'true');
    await tabTo(page, { sel: '#booking-form button[type=submit]' }, 60);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/booking-summary\.html/);
    await expect(page.locator('#confirm-booking')).toBeEnabled();
    await tabTo(page, { sel: '#confirm-booking' }, 80);
    await page.keyboard.press('Enter');
    await expect(page.locator('#confirmation-reference')).toContainText('เลขนัด #');
    expect(await apptCount(db, me.customerId)).toBe(1);
  });
});
