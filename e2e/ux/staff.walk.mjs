// UX walk, staff web on a 1366x768 screen:
// 3) staff opens a table -> bill, 4) staff sells a package, 5) manager corrects a bill, 6) manager orders + receives.
// Starts from the page a user lands on after login (/tables) and uses only the menu and on-screen buttons.
import { test, expect } from '../fixtures.mjs';
import { newCustomer, pickFreeTable, presetButton, stockOf } from '../ui/frontdesk/helpers.mjs';
import { presetByName, stockUpPreset, makeBill, upsertProduct, PRESET_WASH, SVC_HAIRCUT, receiptNo, orderRow } from '../ui/manager/helpers.mjs';
import { walker } from './walk.mjs';

const nav = (page, href) => page.locator(`nav a[href="${href}"]`).first(); // sidebar menu item
const PO_PRODUCT = 'ทดสอบUX สินค้าสั่งซื้อ';
const SUPPLIER = 'ทดสอบUX ซัพพลายเออร์';

test.describe('UX walk: staff @staff', () => {
  test.describe('front desk (nan)', () => {
    test.use({ role: 'staff' });

    test('job 3: open a table for a walk-in, add a preset + a service, take payment, see the receipt', async ({ page, db, api }) => {
      test.setTimeout(180_000);
      const manager = await api('manager');
      await stockUpPreset(manager, db, await presetByName(db, PRESET_WASH));
      const c = await newCustomer(api, { label: 'UXโต๊ะ' });
      const table = await pickFreeTable(db);
      const w = walker(page, 'job3-staff-table-to-bill');

      await page.goto('/tables');
      w.screen('/tables');
      await w.shot('tables');
      await w.click(page.getByRole('button', { name: new RegExp(`^${table}(?!\\d)`) }), `table ${table}`);
      const dialog = page.getByRole('dialog', { name: `โต๊ะ ${table}` });
      w.screen('dialog: โต๊ะ');
      await w.shot('table-dialog');
      await w.fill(dialog.getByRole('textbox', { name: 'ค้นหาลูกค้า' }), c.phone.slice(0, 6));
      await page.waitForTimeout(800);
      await w.shot('customer-search');
      await w.click(dialog.getByRole('button', { name: new RegExp(c.phone) }), 'pick customer');
      await w.shot('customer-picked');
      await w.click(dialog.getByRole('button', { name: 'เปิด Session บริการ' }), 'เปิด Session บริการ');
      await page.waitForURL(/\/sessions\/\d+/);
      const sessionId = Number(page.url().match(/\/sessions\/(\d+)/)[1]);
      w.screen('/sessions/:id');
      await w.shot('session-empty', { full: true });

      await w.click(presetButton(page, PRESET_WASH), `preset ${PRESET_WASH}`);
      const confirm = page.getByRole('dialog', { name: `ยืนยัน ${PRESET_WASH}` });
      w.screen('dialog: ยืนยัน Preset');
      await w.shot('preset-confirm');
      await w.click(confirm.getByRole('button', { name: 'ยืนยันและตัดสต๊อก' }), 'ยืนยันและตัดสต๊อก');
      await expect(confirm).toBeHidden();
      await w.click(page.getByRole('button', { name: '+ เพิ่มบริการ (ไม่ตัดสต๊อก)' }), '+ เพิ่มบริการ');
      const svc = page.getByRole('dialog', { name: 'เพิ่มบริการ (ไม่ตัดสต๊อก)' });
      w.screen('dialog: เพิ่มบริการ');
      await w.fill(svc.getByRole('textbox', { name: 'ค้นหาบริการ' }), 'ตัดผม');
      await w.shot('add-service');
      await w.click(svc.getByRole('button', { name: /ตัดผม \+ สระไดร์/ }), 'service ตัดผม');
      await expect(svc).toBeHidden();
      await w.shot('session-with-lines', { full: true });

      const checkout = page.getByRole('button', { name: /^เช็คบิล/ });
      await w.click(checkout, 'เช็คบิล');
      const bill = page.getByRole('dialog', { name: 'เช็คบิล' });
      w.screen('dialog: เช็คบิล');
      await page.waitForTimeout(800);
      await w.shot('checkout-dialog');
      const pay = bill.getByRole('button', { name: /^ยืนยันรับเงิน/ });
      await w.click(pay, 'ยืนยันรับเงิน (cash, default)');
      await page.waitForURL(/\/receipt\/\d+/);
      w.screen('/receipt/:id');
      await w.shot('receipt', { full: true });
      const { rows: [s] } = await db.query('SELECT status FROM service_sessions WHERE session_id=$1', [sessionId]);
      w.note(`session after pay: ${s.status}`);
      await w.click(page.getByRole('link', { name: '← กลับหน้าโต๊ะ' }), 'กลับหน้าโต๊ะ');
      await w.shot('back-to-tables');
      w.done();
    });

    test('extra: plain staff opens a manager page from a saved link (R8: is there a way back?)', async ({ page }) => {
      const w = walker(page, 'extra-staff-no-permission');
      await page.goto('/purchase-orders');
      w.screen('/purchase-orders (ไม่มีสิทธิ์)');
      await expect(page.getByText('ไม่มีสิทธิ์เข้าหน้านี้')).toBeVisible();
      await w.shot('no-permission');
      const card = page.getByText('ไม่มีสิทธิ์เข้าหน้านี้').locator('xpath=ancestor::*[self::div or self::section][1]');
      w.note(`links/buttons inside the notice: ${await card.locator('a, button').count()}`);
      w.done();
    });

    test('job 4: sell a package to a customer from the customer list', async ({ page, api, db }) => {
      test.setTimeout(120_000);
      const c = await newCustomer(api, { label: 'UXแพ็กเกจ' });
      const w = walker(page, 'job4-staff-sell-package');
      await page.goto('/tables');
      w.screen('/tables');
      await w.click(nav(page, '/customers'), 'menu ลูกค้า');
      w.screen('/customers');
      await w.fill(page.getByRole('textbox').first(), c.phone.slice(0, 6));
      await page.waitForTimeout(800);
      await w.shot('customer-search');
      await w.click(page.getByRole('button', { name: new RegExp(c.phone) }).first(), 'open customer');
      await page.waitForURL(/\/customers\/\d+/);
      w.screen('/customers/:id');
      await w.shot('profile', { full: true });
      await w.click(page.getByRole('button', { name: 'ขายแพ็กเกจ' }), 'ขายแพ็กเกจ');
      const dialog = page.getByRole('dialog', { name: 'ขายแพ็กเกจ' });
      w.screen('dialog: ขายแพ็กเกจ');
      await w.shot('sell-dialog');
      const pick = dialog.locator('select').first();
      const opts = await pick.locator('option').allTextContents();
      w.note(`package options: ${opts.join(' | ')}`);
      await w.select(pick, { index: 1 });
      await w.shot('package-picked');
      const pay = dialog.locator('select').nth(1);
      w.note(`payment options: ${(await pay.locator('option').allTextContents()).join(' | ')} (default: ${await pay.locator('option:checked').textContent()})`);
      await w.click(dialog.getByRole('button', { name: 'ยืนยันการขาย' }), 'ยืนยันการขาย');
      await expect(dialog).toBeHidden();
      await page.waitForTimeout(800);
      w.note(`url after sale: ${new URL(page.url()).pathname}`);
      await w.shot('after-sale', { full: true });
      // where is the receipt? the staff member has to find it
      await w.click(nav(page, '/orders'), 'menu บิล');
      w.screen('/orders');
      await w.shot('orders', { full: false });
      w.done();
    });
  });

  test.describe('manager', () => {
    test.use({ role: 'manager' });

    test('job 5: correct a paid bill (remove a line) and take the money again', async ({ page, api, db }) => {
      test.setTimeout(180_000);
      const manager = await api('manager');
      const wash = await presetByName(db, PRESET_WASH);
      await stockUpPreset(manager, db, wash);
      const c = await newCustomer(api, { label: 'UXแก้บิล' });
      const bill = await makeBill(manager, db, { customerId: c.customerId, lines: [{ preset: wash.preset_id }, { service: SVC_HAIRCUT }] });
      const w = walker(page, 'job5-manager-correct-bill');
      await page.goto('/tables');
      w.screen('/tables');
      await w.click(nav(page, '/orders'), 'menu บิล');
      w.screen('/orders');
      const row = orderRow(page, bill.orderId);
      await expect(row).toBeVisible();
      await w.shot('orders');
      await w.click(row.getByRole('button', { name: 'แก้ไขบิล' }), 'แก้ไขบิล');
      const ask = page.getByRole('dialog', { name: new RegExp(`แก้ไขบิล ${receiptNo(bill.orderId)}`) });
      w.screen('dialog: เหตุผลแก้ไขบิล');
      await w.shot('reason-dialog');
      await w.fill(ask.getByRole('textbox'), 'ลูกค้าไม่ได้ตัดผม');
      await w.click(ask.getByRole('button', { name: 'แก้ไขบิล', exact: true }), 'confirm แก้ไขบิล');
      await page.waitForURL(/\/sessions\/\d+$/);
      w.screen('/sessions/:id (บิลแก้ไข)');
      await w.shot('correction-session', { full: true });
      const line = page.getByRole('listitem').filter({ hasText: 'ตัดผม' }).first();
      await w.click(line.getByRole('button', { name: 'ยกเลิก' }), 'ยกเลิกรายการ ตัดผม');
      const del = page.getByRole('dialog', { name: /ยกเลิกรายการ/ });
      w.screen('dialog: ยกเลิกรายการ');
      await w.shot('remove-line-dialog');
      await w.fill(del.getByRole('textbox'), 'ไม่ได้ทำ');
      await w.click(del.getByRole('button', { name: 'ยกเลิกรายการ', exact: true }), 'confirm remove');
      await expect(del).toBeHidden();
      await w.shot('after-remove', { full: true });
      await w.click(page.getByRole('button', { name: /^เช็คบิล/ }), 'เช็คบิล');
      const pay = page.getByRole('dialog', { name: 'เช็คบิล' });
      w.screen('dialog: เช็คบิล');
      await page.waitForTimeout(800);
      await w.shot('checkout');
      await w.click(pay.getByRole('button', { name: /^ยืนยันรับเงิน/ }), 'ยืนยันรับเงิน');
      await page.waitForURL(/\/receipt\/\d+/);
      w.screen('/receipt/:id');
      await w.shot('receipt', { full: true });
      await page.goto('/orders');
      await w.shot('orders-after', { full: false });
      w.done();
    });

    test('job 6: create a purchase order, then receive it and check stock', async ({ page, api, db }) => {
      test.setTimeout(180_000);
      const admin = await api('admin');
      const manager = await api('manager');
      const productId = await upsertProduct(admin, manager, db, { name: PO_PRODUCT, barcode: 'E2E-UX-0001', unit: 'ชิ้น', price: 0, cost: 40, min: 5, stock: 2 });
      if (!(await db.query('SELECT 1 FROM suppliers WHERE supplier_name=$1', [SUPPLIER])).rowCount) {
        await manager.post('/api/suppliers', { data: { supplier_name: SUPPLIER, phone: '0800000001' } });
      }
      const before = await stockOf(db, productId);
      const w = walker(page, 'job6-manager-po-receive');
      await page.goto('/tables');
      w.screen('/tables');
      await w.click(nav(page, '/purchase-orders'), 'menu ใบสั่งซื้อ');
      w.screen('/purchase-orders');
      await w.shot('po-list');
      await w.click(page.getByRole('button', { name: '+ สร้าง PO' }), '+ สร้าง PO');
      const dialog = page.getByRole('dialog', { name: 'สร้างใบสั่งซื้อ' });
      w.screen('dialog: สร้างใบสั่งซื้อ');
      await w.shot('po-dialog');
      await w.select(dialog.locator('select').first(), { label: SUPPLIER });
      await w.click(dialog.getByRole('button', { name: '+ เพิ่มรายการ' }), '+ เพิ่มรายการ');
      await w.select(dialog.getByLabel('สินค้ารายการที่ 1', { exact: true }), { label: PO_PRODUCT });
      await w.fill(dialog.getByLabel('จำนวนรายการที่ 1', { exact: true }), '10');
      await w.shot('po-filled');
      await w.click(dialog.getByRole('button', { name: 'บันทึก PO' }), 'บันทึก PO');
      await expect(dialog).toBeHidden();
      const { rows: [po] } = await db.query(
        `SELECT po.po_id, po.po_number FROM purchase_orders po JOIN purchase_order_details d USING (po_id) WHERE d.product_id=$1 ORDER BY po.po_id DESC LIMIT 1`, [productId]);
      const card = page.locator('div.card').filter({ has: page.locator('b', { hasText: po.po_number }) });
      await card.scrollIntoViewIfNeeded();
      await w.shot('po-saved');
      // ... the goods arrive (later, maybe another day)
      await w.click(card.getByRole('button', { name: 'รับของ', exact: true }), 'รับของ');
      const rc = page.getByRole('dialog', { name: `รับของตาม ${po.po_number}?` });
      w.screen('dialog: รับของ');
      await w.shot('receive-confirm');
      await w.click(rc.getByRole('button', { name: 'ยืนยันรับของ' }), 'ยืนยันรับของ');
      await expect(card).toContainText('รับของแล้ว');
      await w.shot('received');
      await w.click(nav(page, '/stock'), 'menu สต๊อก');
      w.screen('/stock');
      await w.fill(page.getByLabel('ค้นหาสินค้า'), PO_PRODUCT);
      await w.shot('stock-after');
      w.note(`stock ${before} -> ${await stockOf(db, productId)}`);
      w.done();
    });
  });
});
