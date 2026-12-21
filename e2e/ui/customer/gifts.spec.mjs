// Customer web: gift packages (gift-voucher.html, gift-packages.html) and the account's gift-card tab.
import { test, expect } from '../../fixtures.mjs';
import { expectClickable, signIn } from '../../lib/customer.mjs';

const PACKAGE = 'แพ็กเกจสระไดร์ 3 ครั้ง (SCN)';   // e2e/scripts/seed-scenarios.mjs: 900 baht, 3 x service price 350 = 1,050
const LINE = 'https://lin.ee/8wBuZTO';

test.describe('customer gifts @customer', () => {
  test('package list shows the on-sale package with price and saving; buying leads to the shop LINE link', async ({ page, db }) => {
    const { rows: [v] } = await db.query(`SELECT voucher_id, price, (SELECT s.price * v.uses FROM services s WHERE s.service_id = v.service_id) AS regular FROM vouchers v WHERE voucher_name=$1`, [PACKAGE]);
    const baht = (n) => '฿' + Number(n).toLocaleString('th-TH');
    await page.goto('/gift-voucher.html');
    const card = page.locator('#voucher-grid article', { hasText: PACKAGE });
    await expect(card).toBeVisible();
    await expect(card.locator('.package-price strong')).toHaveText(baht(v.price));
    await expect(card.locator('.package-price s')).toHaveText(baht(v.regular));
    await expect(card.locator('.package-save')).toHaveText(`ประหยัด ${baht(Number(v.regular) - Number(v.price))}`);
    const choose = card.getByRole('link', { name: 'เลือกแพ็กเกจ' });
    await expectClickable(page, choose, 'เลือกแพ็กเกจ');
    await choose.click();

    await expect(page).toHaveURL(new RegExp(`gift-packages\\.html\\?voucher=${v.voucher_id}`));
    const radio = page.locator(`input[name="gift"][value="${v.voucher_id}"]`);
    await expect(radio).toBeChecked();
    await expect(page.locator('#gift-summary')).toContainText(baht(v.price));
    await expect(radio.locator('xpath=..')).toContainText(`ประหยัด ${baht(Number(v.regular) - Number(v.price))}`);
    const submit = page.locator('#gift-form button[type=submit]');
    await expectClickable(page, submit, 'ตรวจสอบ');
    await submit.click();
    const line = page.getByRole('link', { name: 'เปิด LINE ของร้าน' });
    await expect(line).toBeVisible();
    await expect(line).toHaveAttribute('href', LINE);          // href only: never open the LINE link
    await expect(line).toHaveAttribute('target', '_blank');
    await expect(page.locator('#gift-line-message')).toHaveValue(new RegExp(PACKAGE.replace(/[()]/g, '\\$&')));
    await expectClickable(page, line, 'เปิด LINE ของร้าน');
  });

  test('account gift-card tab tells usable, expired and used-up cards apart (customer #2)', async ({ page, api }) => {
    const login = await (await api('anon')).post('/api/auth/customer/login', { data: { identifier: '0898765432', password: 'customer1234' } });
    expect(login.status()).toBe(200);
    await signIn(page, await login.json());
    await page.goto('/account.html#account-vouchers');
    await expect(page.locator('#panel-vouchers')).toBeVisible();
    const items = page.locator('#account-voucher-list .account-voucher-item');
    await expect(items).toHaveCount(3);

    const usable = items.filter({ hasText: 'แพ็กเกจตัดผม 6 เดือน' });
    const expired = items.filter({ hasText: 'หมดอายุเมื่อ' });
    const usedUp = items.filter({ hasText: 'เหลือ 0 ครั้ง' });
    await expect(usable).toHaveCount(1);
    await expect(expired).toHaveCount(1);
    await expect(usedUp).toHaveCount(1);
    await expect(usable.locator('.account-request-status')).toHaveText('ใช้ได้');
    await expect(usable).not.toHaveClass(/is-used/);
    await expect(usable).toContainText('ใช้ได้ถึง');
    for (const dead of [expired, usedUp]) {
      await expect(dead.locator('.account-request-status')).toHaveText('ใช้ไม่ได้แล้ว');
      await expect(dead).toHaveClass(/is-used/);
    }
    // the expired card says when it expired; the used-up one is still valid but has no uses left
    await expect(expired).toContainText('เหลือ 2 ครั้ง');
    await expect(usedUp).toContainText('ใช้ได้ถึง');
    await expect(usedUp).toContainText('ใช้ไปแล้ว 3 จาก 3 ครั้ง');
  });
});
