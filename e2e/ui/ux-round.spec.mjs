// UX round (22 Dec 2026): risky cases around the fixes that the @UX-xx tests do not cover.
import { test, expect } from '../fixtures.mjs';
import { API_URL } from '../playwright.config.mjs';
import { STAFF } from '../lib/accounts.mjs';
import { STAFF_KEY } from '../global-setup.mjs';
import { apiRegister, signIn, customerApi, freeSlot } from '../lib/customer.mjs';
import { newCustomer, upsertProduct } from './manager/helpers.mjs';

const expire = (page) => page.evaluate((k) => {
  const a = JSON.parse(localStorage.getItem(k));
  localStorage.setItem(k, JSON.stringify({ ...a, accessToken: 'expired.token.value', refreshToken: 'revoked-refresh-token-value' }));
}, STAFF_KEY);
const relogin = (page) => page.getByRole('dialog', { name: 'หมดเวลาเข้าสู่ระบบ' });
async function signInAgain(page, acct) {
  await relogin(page).getByLabel('ชื่อผู้ใช้').fill(acct.username);
  await relogin(page).getByLabel('รหัสผ่าน').fill(acct.password);
  await relogin(page).getByRole('button', { name: 'เข้าสู่ระบบและทำต่อ' }).click();
}

test.describe('UX round edge cases (staff) @staff', () => {
  test.use({ role: 'staff' });

  test('Back closes a clean dialog; with typed data it asks, and Back on the question means "keep typing"', async ({ page, api }) => {
    const c = await newCustomer(api, { label: 'back-ซ้อน' });
    await page.goto('/customers');
    await page.goto(`/customers/${c.customerId}`);
    const dialog = page.getByRole('dialog', { name: 'แก้ไขข้อมูลลูกค้า' });
    const ask = page.getByRole('dialog', { name: 'ปิดโดยไม่บันทึก?' });
    await page.getByRole('button', { name: 'แก้ไขข้อมูล' }).click();
    await expect(dialog).toBeVisible();
    await page.goBack();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/customers/${c.customerId}$`));

    await page.getByRole('button', { name: 'แก้ไขข้อมูล' }).click();
    await dialog.getByLabel('บันทึกส่วนตัว').fill('ชอบน้ำอุ่น');
    await page.goBack();
    await expect(ask).toBeVisible();
    await page.goBack();
    await expect(ask).toBeHidden();
    await expect(dialog.getByLabel('บันทึกส่วนตัว')).toHaveValue('ชอบน้ำอุ่น');
    await page.goBack();
    await ask.getByRole('button', { name: 'ปิดและทิ้งข้อมูล' }).click();
    await expect(dialog).toBeHidden();
    // nothing left behind in the history: one more Back really leaves
    await page.goBack();
    await expect(page).toHaveURL(/\/customers$/);
  });

  test('expired login: wrong password is refused in place, the right one keeps the form and saving works', async ({ page, db, api, guard }) => {
    guard.allow(/status of 401/);
    const c = await newCustomer(api, { label: 'หมดเวลา' });
    await page.goto(`/customers/${c.customerId}`);
    await page.getByRole('button', { name: 'แก้ไขข้อมูล' }).click();
    const dialog = page.getByRole('dialog', { name: 'แก้ไขข้อมูลลูกค้า' });
    await dialog.getByLabel('บันทึกส่วนตัว').fill('จดก่อนหมดเวลา');
    await expire(page);
    await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(relogin(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(relogin(page)).toBeVisible();
    await signInAgain(page, { username: STAFF.staff.username, password: 'ผิดแน่นอน' });
    await expect(relogin(page).getByRole('alert')).toBeVisible();
    await signInAgain(page, STAFF.staff);
    await expect(relogin(page)).toBeHidden();
    await expect(dialog.getByLabel('บันทึกส่วนตัว')).toHaveValue('จดก่อนหมดเวลา');
    await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect((await db.query('SELECT notes FROM customers WHERE customer_id=$1', [c.customerId])).rows[0].notes).toBe('จดก่อนหมดเวลา');
  });

  test('expired login: a DIFFERENT person signing in starts at the tables page, the first person\'s form is not kept', async ({ page, api, guard }) => {
    guard.allow(/status of 401/);
    const c = await newCustomer(api, { label: 'คนละคน' });
    await page.goto(`/customers/${c.customerId}`);
    await page.getByRole('button', { name: 'แก้ไขข้อมูล' }).click();
    await page.getByRole('dialog', { name: 'แก้ไขข้อมูลลูกค้า' }).getByLabel('ที่อยู่').fill('บ้านเลขที่ 1');
    await expire(page);
    await page.getByRole('dialog', { name: 'แก้ไขข้อมูลลูกค้า' }).getByRole('button', { name: 'บันทึก', exact: true }).click();
    await signInAgain(page, STAFF.manager);
    await expect(page).toHaveURL(/\/tables$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Dashboard/ })).toBeVisible();
  });

  test('sell-package dialog asks before throwing the choice away, and starts empty next time', async ({ page, api }) => {
    const c = await newCustomer(api, { label: 'ขายค้าง' });
    await page.goto(`/customers/${c.customerId}`);
    await page.getByRole('button', { name: 'ขายแพ็กเกจ' }).click();
    const dialog = page.getByRole('dialog', { name: 'ขายแพ็กเกจ' });
    await dialog.getByLabel('แพ็กเกจ').selectOption({ index: 1 });
    await page.keyboard.press('Escape');
    await page.getByRole('dialog', { name: 'ปิดโดยไม่บันทึก?' }).getByRole('button', { name: 'ปิดและทิ้งข้อมูล' }).click();
    await page.getByRole('button', { name: 'ขายแพ็กเกจ' }).click();
    await expect(dialog.getByLabel('แพ็กเกจ')).toHaveValue('');
  });
});

test.describe('UX round edge cases (manager) @staff', () => {
  test.use({ role: 'manager' });
  test('PO line: ฿0 cost warns but can be saved (free goods); a typed cost survives a unit change', async ({ page, api, db }) => {
    await upsertProduct(await api('admin'), await api('manager'), db, { name: 'ทดสอบUX ของแถม', barcode: 'E2E-UX-0002', unit: 'ชิ้น', price: 0, cost: 0, min: 5, stock: 12 });
    await page.goto('/purchase-orders');
    await page.getByRole('button', { name: '+ สร้าง PO' }).click();
    const d = page.getByRole('dialog', { name: 'สร้างใบสั่งซื้อ' });
    await d.getByRole('button', { name: '+ เพิ่มรายการ' }).click();
    await expect(d.getByRole('button', { name: 'บันทึก PO' })).toBeDisabled(); // no product chosen yet
    await d.getByLabel('สินค้ารายการที่ 1', { exact: true }).selectOption({ label: 'ทดสอบUX ของแถม' });
    await expect(d.getByText(/รายการที่ 1 ราคา ฿0/)).toBeVisible();
    await d.getByLabel('ราคาต่อหน่วยรายการที่ 1', { exact: true }).fill('12.50');
    await expect(d.getByText(/ราคา ฿0/)).toHaveCount(0);
    await d.getByLabel('หน่วยรายการที่ 1', { exact: true }).selectOption('PACK');
    await expect(d.getByLabel('ราคาต่อหน่วยรายการที่ 1', { exact: true })).toHaveValue('12.50');
    await d.getByLabel('ราคาต่อหน่วยรายการที่ 1', { exact: true }).fill('0');
    await d.getByRole('button', { name: 'บันทึก PO' }).click();
    await expect(d).toBeHidden();
  });
});

test.describe('UX round edge cases (customer) @customer', () => {
  test('reschedule starts from the current day and time; saving with nothing changed is refused and the booking stays confirmed', async ({ page, db, api, playwright }) => {
    const me = await apiRegister(await api('anon'), { name: 'ทดสอบUX ไม่เปลี่ยน' });
    const own = await customerApi(playwright, API_URL, me.session);
    const slot = await freeSlot(db, { minutes: 30, skip: 2 });
    const res = await own.post('/api/me/appointments', { data: { service_ids: [8], appointment_time: `${slot.date}T${slot.time}:00` } });
    expect(res.status(), await res.text()).toBe(201);
    const id = (await res.json()).appointment_id;
    try {
      expect((await (await api('manager')).patch(`/api/appointments/${id}`, { data: { status: 'CONFIRMED' } })).status()).toBe(200);
      await signIn(page, me.session);
      await page.goto('/account.html#bookings');
      const item = page.locator(`.account-request-item[data-appointment-id="${id}"]`);
      await item.getByRole('button', { name: 'เลื่อนนัด' }).click();
      await expect(page.locator(`#reschedule-time-${id}`)).toHaveValue(slot.time);
      await item.getByRole('button', { name: 'ยืนยันเลื่อนนัด' }).click();
      await expect(item.getByText('ยังไม่ได้เปลี่ยนวัน เวลา หรือโต๊ะ')).toBeVisible();
      expect((await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [id])).rows[0].status).toBe('CONFIRMED');
    } finally { await own.post(`/api/me/appointments/${id}/cancel`); await own.dispose(); }
  });

  test('the menu item leads a signed-out customer to login and then straight to the bookings tab', async ({ page, api }) => {
    const me = await apiRegister(await api('anon'), { name: 'ทดสอบUX เมนู' });
    await page.goto('/index.html');
    const menu = page.getByRole('button', { name: 'เปิดเมนู' });
    if (await menu.isVisible()) await menu.click();
    await page.locator('#main-navigation').getByRole('link', { name: 'เข้าสู่ระบบ' }).click();
    await page.fill('#login-identifier', me.phone);
    await page.fill('#login-password', me.password);
    await page.locator('button.auth-button[type=submit]').click();
    await expect(page).toHaveURL(/account\.html#bookings$/);
    await expect(page.locator('#panel-bookings')).toBeVisible();
  });
});
