// 31 Dec 2026 round: what the customer sees (B1 messages from the salon, A5/A6 history, B10 expiry, A12 out of stock, B12 promotions).
import { test, expect } from '../../fixtures.mjs';
import { API_URL } from '../../playwright.config.mjs';
import { apiRegister, signIn, customerApi, freeSlot } from '../../lib/customer.mjs';
import { makeBill, SVC_HAIRCUT } from '../manager/helpers.mjs';

const openTab = async (page, key) => {
  const tab = page.locator(`#tab-${key}`);
  if (await tab.isVisible()) await tab.click(); else await page.selectOption('#account-mobile-nav', key);
};

test.describe('fix-all: customer web @customer', () => {
  test('B1: the salon confirms and moves a booking; the customer is told and can acknowledge', async ({ page, db, api, playwright }) => {
    const me = await apiRegister(await api('anon')), own = await customerApi(playwright, API_URL, me.session), staff = await api('staff');
    const slot = await freeSlot(db, { minutes: 30 }), later = await freeSlot(db, { minutes: 30, skip: 3 });
    const { appointment_id: id } = await (await own.post('/api/me/appointments', { data: { service_ids: [8], appointment_time: `${slot.date}T${slot.time}:00` } })).json();
    expect((await staff.patch(`/api/appointments/${id}`, { data: { status: 'CONFIRMED' } })).status()).toBe(200);
    const moved = await staff.patch(`/api/appointments/${id}`, { data: { appointment_time: `${later.date}T${later.time}:00` } });
    expect(moved.status(), await moved.text()).toBe(200);
    await signIn(page, me.session);
    await page.goto('/account.html');
    const box = page.locator('#account-notices');
    await expect(box).toContainText('ร้านยืนยันนัดของคุณแล้ว');
    await expect(box).toContainText('ร้านเปลี่ยนแปลงนัดของคุณ');
    await expect(box).toContainText(`เวลา ${later.time} น.`);
    await page.evaluate(() => localStorage.setItem('my88ContactLanguage', 'en')); await page.reload();
    await expect(box).toContainText('The salon confirmed your booking');
    await box.getByRole('button', { name: 'Got it' }).click();
    await expect(box).toBeHidden();
    await page.reload();
    await expect(page.locator('#member-name')).not.toBeEmpty();
    await expect(box).toBeHidden();
    await own.dispose();
  });

  test('A5/A6: two services in one visit = 1 visit, called by their service names', async ({ page, db, api }) => {
    const me = await apiRegister(await api('anon'));
    await makeBill(await api('manager'), db, { customerId: me.customerId, lines: [{ service: SVC_HAIRCUT }, { service: 8 }] });
    await signIn(page, me.session);
    await page.goto('/account.html#service-history');
    await expect(page.locator('#service-history-summary')).toContainText('1 ครั้ง');
    await expect(page.locator('.history-card')).toHaveCount(2);
    await expect(page.locator('#service-history-list')).toContainText('ตัดผม');
  });

  test('B10: a package that is about to run out of time says how many days are left', async ({ page, db, api }) => {
    const me = await apiRegister(await api('anon')), manager = await api('manager');
    const v = (await (await manager.get('/api/vouchers')).json())[0];
    const card = await manager.post(`/api/customers/${me.customerId}/vouchers`, { data: { voucher_id: v.voucher_id, payment_method: 'CASH' } });
    expect(card.status(), await card.text()).toBe(201);
    await db.query(`UPDATE customer_vouchers SET expired_at = CURRENT_DATE + 10 + TIME '23:00' WHERE customer_id=$1`, [me.customerId]);
    await signIn(page, me.session);
    await page.goto('/account.html'); await openTab(page, 'vouchers');
    await expect(page.locator('#account-voucher-list')).toContainText('เหลืออีก 10 วัน');
  });

  test('A12 + B12: out-of-stock products are marked, current promotions are on the home page', async ({ page, api, db }) => {
    const admin = await api('admin'), tag = Date.now().toString().slice(-6);
    await admin.post('/api/products', { data: { product_name: `แชมพูหมด${tag}`, unit: 'ชิ้น', price: 99, min_stock_level: 0, initial_stock: 0 } });
    const promo = await admin.post('/api/promotions', { data: { promo_name: `โปรหน้าแรก${tag}`, discount_type: 'PERCENT', discount_value: 10, min_spend: 500, start_date: '2026-01-01T00:00:00', end_date: '2030-01-31T23:59:59' } });
    expect(promo.status(), await promo.text()).toBe(201);
    await page.goto('/store.html');
    await expect(page.locator('.showcase-card', { hasText: `แชมพูหมด${tag}` })).toContainText('สินค้าหมดชั่วคราว');
    await page.goto('/index.html');
    const card = page.locator('.home-promotion', { hasText: `โปรหน้าแรก${tag}` });
    await expect(card).toContainText('ลด 10%'); await expect(card).toContainText('฿500');
    await db.query('DELETE FROM promotions WHERE promo_name=$1', [`โปรหน้าแรก${tag}`]);
  });
});
