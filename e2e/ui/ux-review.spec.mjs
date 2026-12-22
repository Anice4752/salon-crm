// Task 10 UX walk findings (UX-17 onwards), each as a repeatable test that fails until the page is improved.
// Found while walking the 6 most frequent jobs (e2e/ux/*.walk.mjs, screenshots in e2e/results/ux/).
// @customer blocks run in customer-mobile / customer-desktop, @staff blocks in staff-desktop / staff-tablet.
import { test, expect } from '../fixtures.mjs';
import { API_URL } from '../playwright.config.mjs';
import { apiRegister, signIn, customerApi, freeSlot } from '../lib/customer.mjs';
import { newCustomer, upsertProduct } from './manager/helpers.mjs';

test.describe('UX walk findings (customer web) @customer', () => {
  test.describe('menu', () => {
    test.use({ role: 'customer' });
    test('a returning customer finds "my bookings" (or login) as a text item in the main menu, not only behind the person icon @UX-17', async ({ page }) => {
      await page.goto('/index.html');
      const menu = page.getByRole('button', { name: 'เปิดเมนู' });
      if (await menu.isVisible()) {
        await menu.click();
        await expect(page.getByRole('link', { name: 'บริการและราคา' }).first()).toBeVisible();
      }
      // any visible link WITH TEXT that leads to the account / bookings / login (the header person icon has no text)
      const textLinks = page.locator('a:visible').filter({ hasText: /\S/ });
      const hrefs = await textLinks.evaluateAll((as) => as.map((a) => a.getAttribute('href') || ''));
      expect(hrefs.filter((h) => /account\.html|login\.html/.test(h)),
        'main menu offers no "การจองของฉัน" / "เข้าสู่ระบบ" item; the only way in is the unlabeled person icon (its drop-down calls the bookings "ประวัติการจอง")').not.toEqual([]);
    });
  });

  test('the reschedule form starts from the booking\'s current date, so moving it by an hour needs no date re-entry @UX-18', async ({ page, db, api, playwright }) => {
    const me = await apiRegister(await api('anon'), { name: 'ทดสอบUX เลื่อนนัด' });
    const own = await customerApi(playwright, API_URL, me.session);
    const slot = await freeSlot(db, { minutes: 30, skip: 1 });
    const res = await own.post('/api/me/appointments', { data: { service_ids: [8], appointment_time: `${slot.date}T${slot.time}:00` } });
    expect(res.status(), await res.text()).toBe(201);
    const id = (await res.json()).appointment_id;
    try {
      await signIn(page, me.session);
      await page.goto('/account.html#bookings');
      const item = page.locator(`.account-request-item[data-appointment-id="${id}"]`);
      await expect(item).toBeVisible();
      await item.getByRole('button', { name: 'เลื่อนนัด' }).click();
      await expect(page.locator(`#reschedule-date-${id}`), 'date box starts empty (mm/dd/yyyy): the customer must pick the same day again').toHaveValue(slot.date);
    } finally {
      await own.post(`/api/me/appointments/${id}/cancel`);
      await own.dispose();
    }
  });
});

test.describe('UX walk findings (staff web) @staff', () => {
  test.use({ role: 'staff' });
  test('a staff member who opens a manager page (old bookmark / shared link) is told who can open it and gets a button back @UX-19', async ({ page }) => {
    await page.goto('/purchase-orders');
    const notice = page.getByText('ไม่มีสิทธิ์เข้าหน้านี้');
    await expect(notice).toBeVisible();
    const card = notice.locator('xpath=ancestor-or-self::div[contains(@class,"card")][1]');
    await expect(card.getByRole('link').or(card.getByRole('button')).first(), 'the notice is one grey line: no way back, no word on which role is needed').toBeVisible({ timeout: 3_000 });
  });

  test('after selling a package the staff member gets the receipt (like after a table bill), not just a toast @UX-21', async ({ page, api }) => {
    const c = await newCustomer(api, { label: 'UXใบเสร็จแพ็กเกจ' });
    await page.goto(`/customers/${c.customerId}`);
    await page.getByRole('button', { name: 'ขายแพ็กเกจ' }).click();
    const dialog = page.getByRole('dialog', { name: 'ขายแพ็กเกจ' });
    await dialog.locator('select').first().selectOption({ index: 1 });
    await dialog.getByRole('button', { name: 'ยืนยันการขาย' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('ขายแพ็กเกจแล้ว')).toBeVisible();
    await expect.poll(async () => /\/receipt\//.test(page.url()) || (await page.locator('a[href*="/receipt/"]').count()) > 0,
      { message: 'no receipt page or link after the sale: the customer has paid, the staff must hunt for the bill in "บิลวันนี้"', timeout: 5_000 }).toBe(true);
  });
});

test.describe('UX walk findings (manager) @staff', () => {
  test.use({ role: 'manager' });
  test('a line added by hand to a purchase order is filled like the ⚡ lines (cost price, base unit for single items) and the boxes are labelled @UX-20', async ({ page, api, db }) => {
    await upsertProduct(await api('admin'), await api('manager'), db, { name: 'ทดสอบUX สินค้าสั่งซื้อ', barcode: 'E2E-UX-0001', unit: 'ชิ้น', price: 0, cost: 40, min: 5, stock: 12 });
    await page.goto('/purchase-orders');
    await page.getByRole('button', { name: '+ สร้าง PO' }).click();
    const dialog = page.getByRole('dialog', { name: 'สร้างใบสั่งซื้อ' });
    await dialog.getByRole('button', { name: '+ เพิ่มรายการ' }).click();
    await dialog.getByLabel('สินค้ารายการที่ 1', { exact: true }).selectOption({ label: 'ทดสอบUX สินค้าสั่งซื้อ' });
    // nothing is saved: the dialog is closed at the end
    expect.soft(await dialog.getByLabel('ราคาต่อหน่วยรายการที่ 1', { exact: true }).inputValue(), 'unit price stays 0 (the ⚡ button would use cost_price 40): a PO saved like this costs ฿0').toBe('40');
    expect.soft(await dialog.getByLabel('หน่วยรายการที่ 1', { exact: true }).inputValue(), 'a single-piece product (pack_size 1) is ordered in "แพ็ก" by default').toBe('BASE');
    await expect.soft(dialog.getByText(/^(จำนวน|ราคา)/).first(), 'the 4 boxes of a line have no visible label (only aria-label)').toBeVisible({ timeout: 2_000 });
    await page.keyboard.press('Escape');
  });
});
