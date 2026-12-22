// Problems a reviewer hit while using the customer site as a real customer (22 Dec 2026).
import { test, expect } from '../../fixtures.mjs';
import { API_URL } from '../../playwright.config.mjs';
import { apiRegister, signIn, customerApi, freeSlot } from '../../lib/customer.mjs';

const isMobile = (page) => page.viewportSize().width < 700;
async function member(api, name) { return apiRegister(await api('anon'), { name }); }
const draftOf = (slot, extra = {}) => ({ serviceIds: [8], staffId: null, date: slot.date, time: slot.time, tableMode: 'auto', tableNumber: null, note: '', ...extra });
const putDraft = (page, draft) => page.evaluate((d) => sessionStorage.setItem('salon.booking.draft', JSON.stringify(d)), draft);

test.describe('customer review round @customer', () => {
  test('B1 after rescheduling, the result and the moved booking are on screen', async ({ page, db, api, playwright }) => {
    const me = await member(api, 'ทดสอบรีวิว เลื่อน');
    const own = await customerApi(playwright, API_URL, me.session);
    const [a, b] = [await freeSlot(db, { minutes: 30, skip: 4 }), await freeSlot(db, { minutes: 30, skip: 6 })];
    const res = await own.post('/api/me/appointments', { data: { service_ids: [8], appointment_time: `${a.date}T${a.time}:00` } });
    expect(res.status(), await res.text()).toBe(201);
    const id = (await res.json()).appointment_id;
    try {
      await signIn(page, me.session);
      await page.goto('/account.html#bookings');
      const item = page.locator(`.account-request-item[data-appointment-id="${id}"]`);
      await item.getByRole('button', { name: 'เลื่อนนัด' }).click();
      await page.locator(`#reschedule-date-${id}`).fill(b.date);
      await expect(page.locator(`#reschedule-time-${id} option[value="${b.time}"]:not([disabled])`)).toHaveCount(1);
      await page.locator(`#reschedule-time-${id}`).selectOption(b.time);
      await expect(item.locator('.seat-grid.is-loading')).toHaveCount(0);
      await item.getByRole('button', { name: 'ยืนยันเลื่อนนัด' }).click();
      const done = page.getByRole('status').filter({ hasText: 'เลื่อนนัดแล้ว' });
      await expect(done).toBeInViewport();
      expect((await done.boundingBox()).height).toBeGreaterThan(15); // really visible, not screen-reader only
      await expect(item).toContainText(b.time);
    } finally { await own.post(`/api/me/appointments/${id}/cancel`); await own.dispose(); }
  });

  test('B2 every popular search finds something, and everyday words match the menu', async ({ page }) => {
    await page.goto('/index.html');
    await page.getByRole('button', { name: 'เปิดการค้นหา' }).click();
    const links = await page.locator('.nav-search-results a').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
    expect(links.length).toBeGreaterThan(1);
    for (const href of links.filter((h) => h.startsWith('services.html'))) {
      await page.goto('/' + href);
      await expect(page.locator('#service-result-count'), href).toHaveText(/พบบริการ [1-9]\d* รายการ/);
    }
    for (const word of ['ทำสีผม', 'ยืดผม', 'ดัดผม', 'สระผม']) {
      await page.locator('#service-search').fill(word);
      await expect(page.locator('#service-result-count'), word).toHaveText(/พบบริการ [1-9]\d* รายการ/);
    }
    await page.locator('#service-search').fill('ไม่มีบริการนี้');
    await expect(page.locator('#service-result-count')).toHaveText('พบบริการ 0 รายการ');
    // things people look for in the header search
    for (const [word, title] of [['เลื่อนนัด', 'การจองของฉัน'], ['ยกเลิกนัด', 'การจองของฉัน'], ['เวลาเปิด', 'หน้าแรก'], ['เบอร์โทร', 'หน้าแรก']]) {
      await page.getByRole('button', { name: 'เปิดการค้นหา' }).click();
      await page.locator('#nav-search-input').fill(word);
      await expect(page.locator('.nav-search-results a').filter({ hasText: title }).first(), word).toBeVisible();
      await page.keyboard.press('Escape');
    }
  });

  test('B3 the page says the request was sent, and still does after a refresh', async ({ page, db, api, playwright }) => {
    const me = await member(api, 'ทดสอบรีวิว รีเฟรช');
    const own = await customerApi(playwright, API_URL, me.session);
    const slot = await freeSlot(db, { minutes: 30, skip: 8 });
    await signIn(page, me.session);
    await page.goto('/index.html');
    await putDraft(page, draftOf(slot));
    await page.goto('/booking-summary.html');
    try {
      await page.getByRole('button', { name: 'ยืนยันการจอง' }).click();
      await expect(page.getByRole('heading', { name: 'ส่งคำขอจองแล้ว' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'ตรวจสอบคำขอจอง' })).toHaveCount(0);
      await expect(page.getByText('มาช้าเกิน 30 นาที ร้านอาจให้คิวถัดไปก่อน')).toBeVisible();
      await expect(page.getByRole('link', { name: 'แก้ไขโต๊ะ' })).toBeHidden();
      await expect(page.getByRole('link', { name: 'ดูนัดของฉัน' })).toBeVisible();
      await page.reload();
      await expect(page.getByText('ยังไม่มีรายละเอียดการจอง')).toBeHidden();
      await expect(page.getByRole('heading', { name: 'ส่งคำขอจองแล้ว' })).toBeInViewport(); // not scrolled down to the footer
      await page.getByRole('link', { name: 'ดูนัดของฉัน' }).click();
      await expect(page).toHaveURL(/account\.html#bookings$/);
      await expect(page.locator('.account-request-item')).toContainText(slot.time);
    } finally {
      for (const a of await (await own.get('/api/me/appointments')).json()) await own.post(`/api/me/appointments/${a.appointment_id}/cancel`);
      await own.dispose();
    }
  });

  test('B3 cancelling right after booking: a refresh no longer says it was sent', async ({ page, db, api }) => {
    const me = await member(api, 'ทดสอบรีวิว ยกเลิก');
    const slot = await freeSlot(db, { minutes: 30, skip: 10 });
    await signIn(page, me.session);
    await page.goto('/index.html');
    await putDraft(page, draftOf(slot));
    await page.goto('/booking-summary.html');
    await page.getByRole('button', { name: 'ยืนยันการจอง' }).click();
    await page.getByRole('button', { name: 'ยกเลิกการจอง' }).click();
    await page.getByRole('button', { name: 'ยืนยันการยกเลิก' }).click();
    await expect(page.getByRole('heading', { name: 'ยกเลิกนัดแล้ว' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'ส่งคำขอจองแล้ว' })).toHaveCount(0);
    await page.reload();
    await expect(page.getByText('ส่งคำขอจองแล้ว')).toHaveCount(0);
  });

  test('B4 services picked on the menu page follow the customer through login to the booking page, once', async ({ page, api }) => {
    const me = await member(api, 'ทดสอบรีวิว ตะกร้า');
    await page.goto('/services.html');
    await page.locator('#service-catalog-grid [data-select-service="8"]').click();
    await page.goto('/booking.html'); // the menu / shortcut link, not the button inside the basket
    await page.fill('#login-identifier', me.phone);
    await page.fill('#login-password', me.password);
    await page.locator('button.auth-button[type=submit]').click();
    await expect(page).toHaveURL(/booking\.html/);
    await expect(page.locator('#booking-selection-count')).toHaveText('เลือกแล้ว 1 รายการ');
    // removed on the booking page = stays removed after a refresh
    await page.locator('.booking-selection-remove').click();
    await expect(page.locator('#booking-selection-count')).toHaveText('เลือกแล้ว 0 รายการ');
    await page.reload();
    await expect(page.locator('#booking-service-count')).toHaveText(/ทั้งหมด/);
    await expect(page.locator('#booking-selection-count')).toHaveText('เลือกแล้ว 0 รายการ');
  });

  test('B5 B6 registration: "edit" opens step 1 at its heading; a Buddhist-era birth year is understood', async ({ page, db }) => {
    const phone = '098' + String(Date.now()).slice(-7);
    await page.goto('/register.html');
    const f = (name, value) => page.locator(`[name="${name}"]`).fill(value);
    await f('firstName', 'ทดสอบรีวิว'); await f('lastName', 'พ.ศ.'); await f('phone', phone); await f('email', `r${phone}@example.test`);
    await f('password', 'Testpass123'); await f('passwordConfirm', 'Testpass123');
    await f('birthdayDay', '5'); await f('birthdayMonth', '3'); await f('birthdayYear', '2535');
    await page.locator('#registration-next').click();
    await page.locator('#registration-skip-health').click();
    await expect(page.locator('#registration-review')).toBeVisible();
    await page.getByRole('button', { name: 'แก้ไขข้อมูลเพิ่มเติมและที่อยู่' }).click();
    const heading = page.locator('.registration-step:not([hidden]) h2').first();
    await expect(page.locator('[name="firstName"]')).toBeVisible();
    await page.waitForTimeout(400); // the browser restores its scroll position after popstate
    await expect(heading).toBeInViewport();
    await page.locator('#registration-next').click();
    await page.locator('#registration-skip-health').click();
    await page.locator('[name="mediaConsent"][value="anonymous"]').check();
    await page.locator('[name="consent"]').check(); await page.locator('[name="healthConsent"]').check();
    await page.locator('#registration-submit').click();
    await expect(page).not.toHaveURL(/register\.html/);
    expect((await db.query(`SELECT to_char(dob,'YYYY-MM-DD') AS dob FROM customers WHERE phone=$1`, [phone])).rows[0].dob).toBe('1992-03-05');
  });

  test('B7 a phone number typed with dashes or spaces logs in', async ({ page, api }) => {
    const me = await member(api, 'ทดสอบรีวิว ขีด');
    await page.goto('/login.html');
    await page.fill('#login-identifier', `${me.phone.slice(0, 3)}-${me.phone.slice(3, 6)} ${me.phone.slice(6)}`);
    await page.fill('#login-password', me.password);
    await page.locator('button.auth-button[type=submit]').click();
    await expect(page).not.toHaveURL(/login\.html/);
  });

  test('B8 B9 a chosen table keeps its name after a refresh; the current booking step is not cut off', async ({ page, db, api }) => {
    const { rows: [t] } = await db.query(`SELECT table_number, display_name FROM salon_tables WHERE display_name IS NOT NULL AND display_name <> table_number AND (category_ids IS NULL OR (SELECT category_id FROM services WHERE service_id=8) = ANY(category_ids)) ORDER BY table_number LIMIT 1`);
    const me = await member(api, 'ทดสอบรีวิว โต๊ะ');
    const slot = await freeSlot(db, { minutes: 30, tables: [t.table_number], skip: 12 });
    await signIn(page, me.session);
    await page.goto('/index.html');
    await putDraft(page, draftOf(slot));
    await page.goto('/booking.html');
    await page.locator(`.seat-card[data-table-number="${t.table_number}"]`).click();
    await expect(page.locator('#booking-live-seat')).toContainText(t.display_name);
    await page.reload();
    await expect(page.locator('.seat-card[aria-pressed="true"]')).toHaveCount(1);
    await expect(page.locator('#booking-live-seat')).toContainText(t.display_name);
    await page.goto('/booking-summary.html');
    const box = await page.locator('.booking-steps [aria-current="step"]').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    if (isMobile(page)) expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width + 1);
  });
});
