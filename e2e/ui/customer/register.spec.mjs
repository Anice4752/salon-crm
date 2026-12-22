// Customer web: self-registration (register.html, 3 steps). Runs in customer-mobile and customer-desktop.
import { test, expect } from '../../fixtures.mjs';
import { uniquePhone } from '../../lib/accounts.mjs';
import { registerCustomer, expectClickable, PASSWORD } from '../../lib/customer.mjs';

// The brief asks for the helper to be exported from this file; it lives in lib/customer.mjs so other
// spec files can import it without importing a test file.
export { registerCustomer };

async function fillStep1(page, phone, { name = ['สมหญิง', 'ทดสอบระบบ'] } = {}) {
  await page.goto('/register.html');
  await page.fill('#first-name', name[0]);
  await page.fill('#last-name', name[1]);
  await page.fill('#phone', phone);
  await page.fill('#register-email', `${phone}@example.test`);
  await page.fill('#password', PASSWORD);
  await page.fill('#password-confirm', PASSWORD);
}

test.describe('customer registration @customer', () => {
  test('3-step registration with health data and consent logs the customer in and writes one customer + one health record', async ({ page, db }) => {
    const phone = uniquePhone();
    await page.goto('/register.html');
    await expectClickable(page, page.locator('#registration-next'), 'ถัดไป');
    const { customerId } = await registerCustomer(page, { phone, name: 'สมหญิง ทดสอบระบบ' });
    expect(customerId).toBeGreaterThan(0);
    await expect(page).toHaveURL(/account\.html/);
    await expect(page.locator('#member-name')).toContainText('สมหญิง');
    expect(await page.evaluate(() => window.SalonApi.isLoggedIn())).toBe(true);

    const c = await db.query('SELECT customer_id, customer_name, email, pdpa_consent_at FROM customers WHERE phone=$1', [phone]);
    expect(c.rows).toHaveLength(1);
    expect(c.rows[0].customer_name).toBe('สมหญิง ทดสอบระบบ');
    expect(c.rows[0].pdpa_consent_at).not.toBeNull();
    const h = await db.query('SELECT answers, source FROM customer_health_records WHERE customer_id=$1', [c.rows[0].customer_id]);
    expect(h.rows).toHaveLength(1);
    expect(h.rows[0].source).toBe('register');
    expect(h.rows[0].answers.chemical_allergy).toBe('yes');
    expect(h.rows[0].answers.service_allergies).toContain('ต่อขนตา');
  });

  test('registering an existing phone shows a Thai "already registered" message and creates no second row', async ({ page, db, guard }) => {
    // the API answers 409 on purpose; Chrome logs every non-2xx fetch as a console.error
    guard.allow(/409 \(Conflict\)/);
    const phone = uniquePhone();
    await registerCustomer(page, { phone });
    // second attempt: a fresh browser state (logged-in users are redirected away from register.html)
    await page.evaluate(() => localStorage.clear());
    await fillStep1(page, phone, { name: ['คนซ้ำ', 'เบอร์เดิม'] });
    await page.fill('#register-email', `other-${phone}@example.test`);
    await page.click('#registration-next');
    await page.click('#registration-skip-health');
    await page.check('input[name="mediaConsent"][value="none"]');
    await page.check('input[name="consent"]');
    await page.click('#registration-submit');
    await expect(page.locator('#registration-status')).toContainText('เบอร์โทรนี้ลงทะเบียนแล้ว');
    await expect(page).toHaveURL(/register\.html/);
    expect((await db.query('SELECT count(*)::int AS n FROM customers WHERE phone=$1', [phone])).rows[0].n).toBe(1);
    await expect(page.locator('#registration-submit')).toBeEnabled(); // can retry
  });

  test('not ticking the consent boxes blocks submission', async ({ page, db }) => {
    const phone = uniquePhone();
    await fillStep1(page, phone);
    await page.click('#registration-next');
    await page.check('input[name="chemicalAllergy"][value="no"]'); // one answer is already health data
    await page.click('#registration-next');
    await expect(page.locator('#registration-confirm')).toBeVisible();
    await expectClickable(page, page.locator('#registration-submit'), 'ยืนยันการลงทะเบียน');
    await page.check('input[name="mediaConsent"][value="review"]');
    // neither box ticked
    await page.click('#registration-submit');
    await expect(page.locator('#error-consent')).toBeVisible();
    await expect(page).toHaveURL(/register\.html/);
    // only the privacy box ticked: the health-data consent still blocks
    await page.check('input[name="consent"]');
    await page.click('#registration-submit');
    await expect(page.locator('#error-healthConsent')).toBeVisible();
    await expect(page).toHaveURL(/register\.html/);
    expect((await db.query('SELECT count(*)::int AS n FROM customers WHERE phone=$1', [phone])).rows[0].n).toBe(0);
  });

  test('skipping the health questions: no health consent is asked, sign-up works and no health record is stored', async ({ page, db }) => {
    const phone = uniquePhone();
    await fillStep1(page, phone);
    await page.click('#registration-next');
    // answer and tick first, then go back and skip: the box goes away again
    await page.fill('#health', 'ไมเกรน');
    await page.click('#registration-next');
    await page.check('input[name="healthConsent"]');
    await page.click('#registration-back');
    await page.click('#registration-skip-health');
    await expect(page.locator('#registration-confirm')).toBeVisible();
    await expect(page.locator('input[name="healthConsent"]')).toBeHidden();
    await page.check('input[name="mediaConsent"][value="none"]');
    await page.check('input[name="consent"]');
    await page.click('#registration-submit');
    await page.waitForURL(/account\.html/);
    const { rows: [c] } = await db.query('SELECT customer_id FROM customers WHERE phone=$1', [phone]);
    expect((await db.query('SELECT count(*)::int AS n FROM customer_health_records WHERE customer_id=$1', [c.customer_id])).rows[0].n).toBe(0);
    await expect(page.getByText('ยังไม่ได้กรอกข้อมูลสุขภาพ')).toBeAttached();
  });

  for (const [label, bad] of [['9 digits', '081234567'], ['letters in the number', '08123abc45']]) {
    test(`phone with ${label} shows the error on the phone field and stays on step 1`, async ({ page }) => {
      await fillStep1(page, bad);
      await page.click('#registration-next');
      const err = page.locator('#error-phone');
      await expect(err).toBeVisible();
      await expect(err).toContainText('10 หลัก');
      await expect(page.locator('#phone')).toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('#registration-personal')).toBeVisible();
    });
  }

  test('in-form Back from step 2 keeps what was typed', async ({ page }) => {
    await fillStep1(page, uniquePhone());
    await page.click('#registration-next');
    await page.check('input[name="chemicalAllergy"][value="yes"]');
    await page.fill('#chemical-details', 'แพ้น้ำยาดัด');
    await page.fill('#health', 'ไมเกรน');
    await page.click('#registration-back');
    await expect(page.locator('#first-name')).toHaveValue('สมหญิง');
    await page.click('#registration-next');
    await expect(page.locator('#chemical-details')).toHaveValue('แพ้น้ำยาดัด');
    await expect(page.locator('#health')).toHaveValue('ไมเกรน');
  });

  test('browser Back goes one step back inside the form (nothing lost), and only leaves from step 1 @UX-01', async ({ page }) => {
    await page.goto('/index.html');
    const phone = uniquePhone();
    await fillStep1(page, phone);
    await page.click('#registration-next');
    await page.check('input[name="chemicalAllergy"][value="yes"]');
    await page.fill('#chemical-details', 'แพ้น้ำยาดัด');
    await page.goBack();
    await expect(page).toHaveURL(/register\.html/);
    await expect(page.locator('#first-name')).toBeVisible();
    await expect(page.locator('#phone')).toHaveValue(phone);
    await page.goForward();
    await expect(page.locator('#chemical-details')).toHaveValue('แพ้น้ำยาดัด');
    // the in-form buttons and the browser history stay in step
    await page.click('#registration-next');
    await expect(page.locator('#registration-submit')).toBeVisible();
    await page.click('#registration-back');
    await expect(page.locator('#chemical-details')).toBeVisible();
    await page.click('#registration-back');
    await expect(page.locator('#first-name')).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/index\.html/);
    // health answers are sensitive: never written to the device
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
    expect(stored).not.toContain('แพ้น้ำยาดัด');
  });
});
