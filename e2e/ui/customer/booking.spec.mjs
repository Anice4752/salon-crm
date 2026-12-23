// Customer web: booking flow (booking.html -> booking-summary.html). Each test uses its own freshly
// registered customer (API) so appointments never collide with other tests / the seed customer.
import { test, expect } from '../../fixtures.mjs';
import { CUSTOMER } from '../../lib/accounts.mjs';
import { closingSlot } from '../../lib/dates.mjs';
import { API_URL } from '../../playwright.config.mjs';
import { apiRegister, signIn, customerApi, freeSlot, addMinutes, expectClickable } from '../../lib/customer.mjs';

const DRAFT = 'salon.booking.draft';
const SVC = { cut: 4, dry: 8 };           // ตัดผม + สระไดร์ (45) + สระไดร์ (30), both category 4 -> T03 + all-purpose tables
const MINUTES = 75;
const CLOSE_SVCS = [8, 5];                // สระไดร์ (30) + ทรีทเม้นท์ (30) = 60 min, on the 30-min slot grid
const STYLIST = 3;                         // ช่างแนน

async function pickServicesAndTime(page, { date, time, stylist = STYLIST }) {
  await page.goto('/booking.html');
  await expect(page.locator('.booking-service-card').first()).toBeVisible();
  await page.locator(`.booking-service-card[data-service-id="${SVC.cut}"]`).click();
  await page.locator(`.booking-service-card[data-service-id="${SVC.dry}"]`).click();
  await expect(page.locator('#booking-selection-count')).toContainText('2');
  if (stylist) await page.selectOption('#stylist', String(stylist));
  await page.fill('#date', date);
  await page.locator('#date').dispatchEvent('change');
  await expect(page.locator(`#time option[value="${time}"]`)).toBeEnabled();
  await page.selectOption('#time', time);
}

test.describe('customer booking @customer', () => {
  test('two services + stylist + own table + note: summary shows the customer-facing table name and the DB has the appointment @BUG-03', async ({ page, db, api }) => {
    const anon = await api('anon');
    const slot = await freeSlot(db, { minutes: MINUTES, staffId: STYLIST, tables: ['T03'] });
    const me = await apiRegister(anon);
    await signIn(page, me.session);
    await pickServicesAndTime(page, slot);

    // choose table T03 ("โต๊ะตัด/สระ") by hand
    const seat = page.locator('.seat-card[data-table-number="T03"]');
    await expect(seat).toBeEnabled();
    await expect(seat).toContainText('โต๊ะตัด/สระ');
    await expectClickable(page, seat, 'seat T03');
    await seat.click();
    await expect(page.locator('#booking-live-seat')).toContainText('โต๊ะตัด/สระ');
    await page.selectOption('#booking-note', { index: 1 });
    const noteText = await page.locator('#booking-note option:checked').textContent();

    const submit = page.locator('#booking-form button[type=submit]');
    await expectClickable(page, submit, 'ตรวจสอบรายละเอียด');
    await submit.click();
    await expect(page).toHaveURL(/booking-summary\.html/);
    await expect(page.locator('#booking-service')).toContainText('ตัดผม + สระไดร์');
    await expect(page.locator('#booking-service')).toContainText('สระไดร์');
    await expect(page.locator('#booking-table')).toHaveText('โต๊ะตัด/สระ');   // before sending
    await expect(page.locator('#booking-note')).toHaveText(noteText.trim());

    const confirm = page.locator('#confirm-booking');
    await expectClickable(page, confirm, 'ยืนยัน');
    await confirm.click();
    await expect(page.locator('#confirmation-reference')).toContainText('เลขนัด #');

    const a = await db.query('SELECT appointment_id, status, staff_id, table_number, table_mode, note, appointment_time FROM appointments WHERE customer_id=$1', [me.customerId]);
    expect(a.rows).toHaveLength(1);
    // new requests start as PENDING ("รอร้านยืนยัน", UI + schema default); the shop confirms later
    expect(a.rows[0].status).toBe('PENDING');
    expect(a.rows[0].table_number).toBe('T03');
    expect(a.rows[0].table_mode).toBe('manual');
    expect(a.rows[0].staff_id).toBe(STYLIST);
    expect(a.rows[0].note).toBe(noteText.trim());
    const s = await db.query('SELECT service_id FROM appointment_services WHERE appointment_id=$1 ORDER BY 1', [a.rows[0].appointment_id]);
    expect(s.rows.map((r) => r.service_id)).toEqual([SVC.cut, SVC.dry]);
    // after sending, the table must still be shown by its customer-facing name, not the code (BUG-03)
    await expect(page.locator('#booking-table')).toHaveText('โต๊ะตัด/สระ');
  });

  test('a time restored from an earlier visit can be cleared, and does not come back by itself @CR-24DEC', async ({ page, db, api }) => {
    const slot = await freeSlot(db, { minutes: MINUTES, staffId: STYLIST });
    const me = await apiRegister(await api('anon'));
    await signIn(page, me.session);
    await pickServicesAndTime(page, slot);
    await page.reload();
    await expect(page.locator('#time')).toHaveValue(slot.time); // the earlier choice is still restored
    await page.selectOption('#time', '');
    await expect(page.locator('#time')).toHaveValue('');
    await page.locator(`.booking-service-card[data-service-id="${SVC.dry}"]`).click();
    await expect(page.locator('#time')).toHaveValue('');
    await expect(page.locator('#booking-live-date')).toContainText('ยังไม่ได้เลือกเวลา');
  });

  test('letting the shop pick the table: summary after sending shows the table name, not the code (HANDOFF item) @BUG-03', async ({ page, db, api }) => {
    const anon = await api('anon');
    const slot = await freeSlot(db, { minutes: MINUTES, staffId: STYLIST, from: undefined, skip: 2 });
    const me = await apiRegister(anon);
    await signIn(page, me.session);
    await pickServicesAndTime(page, slot);
    await expect(page.locator('.seat-auto')).toBeEnabled();
    await page.locator('.seat-auto').click();
    await expect(page.locator('.seat-auto')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#booking-form button[type=submit]').click();
    await expect(page).toHaveURL(/booking-summary\.html/);
    await expect(page.locator('#booking-table')).toHaveText('ร้านจัดโต๊ะให้');
    await page.locator('#confirm-booking').click();
    await expect(page.locator('#confirmation-reference')).toContainText('เลขนัด #');

    const a = await db.query(
      `SELECT a.table_number, t.display_name FROM appointments a LEFT JOIN salon_tables t USING (table_number) WHERE a.customer_id=$1`, [me.customerId]);
    expect(a.rows).toHaveLength(1);
    expect(a.rows[0].table_number).toBeTruthy();
    const expected = a.rows[0].display_name || a.rows[0].table_number;
    const shown = (await page.locator('#booking-table').textContent()).trim();
    expect(shown, `summary shows "${shown}" but the table's customer-facing name is "${expected}"`).toBe(expected);
  });

  test('a time that would end after closing cannot be chosen, with an explanation; the server refuses it too', async ({ page, db, api, playwright, guard }) => {
    // the API answers 400 OUTSIDE_HOURS on purpose; Chrome logs each failed fetch as a console.error
    guard.allow(/status of 400/);
    const anon = await api('anon');
    const start = closingSlot({ minutes: 60 });
    const late = addMinutes(start, 30);                       // ends 30 min after closing
    const me = await apiRegister(anon);
    await signIn(page, me.session);
    await page.goto(`/booking.html?service=${CLOSE_SVCS.join(',')}`);
    await expect(page.locator('#booking-selection-count')).toContainText('2');
    await page.fill('#date', late.date);
    await page.locator('#date').dispatchEvent('change');
    await expect(page.locator(`#time option[value="${start.time}"]`)).toHaveCount(1);
    await expect(page.locator(`#time option[value="${late.time}"]`), 'start time that overruns closing is not offered').toHaveCount(0);
    await expect(page.locator('#duration-hint')).toContainText('เสร็จก่อนร้านปิด');

    // tampered draft (hand-edited sessionStorage / stale tab) -> summary -> confirm: refused with a Thai message + link back
    // leave booking.html first: its own late table/time refresh calls saveDraft() and would overwrite the tampered draft
    await page.goto('/about.html');
    await page.evaluate(([k, d]) => sessionStorage.setItem(k, JSON.stringify(d)), [DRAFT, {
      serviceIds: CLOSE_SVCS, staffId: null, date: late.date, time: late.time, tableMode: 'auto', tableNumber: null, note: '' }]);
    await page.goto('/booking-summary.html');
    await page.locator('#confirm-booking').click();
    await expect(page.locator('#confirmation-error')).toContainText('ร้านรับนัด');
    await expect(page.locator('#confirmation-error a')).toBeVisible();
    expect((await db.query('SELECT count(*)::int n FROM appointments WHERE customer_id=$1', [me.customerId])).rows[0].n).toBe(0);

    const own = await customerApi(playwright, API_URL, me.session, { entries: guard.entries });
    const res = await own.post('/api/me/appointments', { data: { service_ids: CLOSE_SVCS, appointment_time: `${late.date}T${late.time}:00` } });
    expect(res.status()).toBe(400);
    expect((await res.json()).error.code).toBe('OUTSIDE_HOURS');
    await own.dispose();
  });

  test('not logged in: pressing book leads to login and back to the same booking with the chosen services', async ({ page }) => {
    await page.goto('/services.html');
    const pick = (id) => page.locator(`.service-card-link[data-select-service="${id}"]`).first();
    await expect(pick(SVC.cut)).toBeVisible();
    await pick(SVC.cut).click();
    await pick(SVC.dry).click();
    await page.locator('#selection-toggle').click();
    await page.locator('#selection-book').click();
    await expect(page).toHaveURL(/login\.html\?next=booking\.html/);
    await page.fill('#login-identifier', CUSTOMER.phone);
    await page.fill('#login-password', CUSTOMER.password);
    await page.click('#login-form button[type=submit]');
    await expect(page).toHaveURL(/booking\.html/);
    await expect(page.locator('#booking-selection-count')).toContainText('2');
    await expect(page.locator(`.booking-service-card[data-service-id="${SVC.cut}"] input`)).toBeChecked();
    await expect(page.locator(`.booking-service-card[data-service-id="${SVC.dry}"] input`)).toBeChecked();
  });

  test('log out clears the unfinished booking draft', async ({ page, api }) => {
    const anon = await api('anon');
    const me = await apiRegister(anon);
    await signIn(page, me.session);
    await page.goto(`/booking.html?service=${SVC.cut}`);
    await expect(page.locator('#booking-selection-count')).toContainText('1');
    await page.selectOption('#booking-note', { index: 1 });
    expect(await page.evaluate((k) => sessionStorage.getItem(k), DRAFT)).toContain(`${SVC.cut}`);
    await page.goto('/account.html');
    await page.locator('#logout-btn').click();
    await page.waitForURL(/index\.html|\/$/);
    expect(await page.evaluate((k) => sessionStorage.getItem(k), DRAFT)).toBeNull();
    expect(await page.evaluate(() => window.SalonApi.isLoggedIn())).toBe(false);
    // logging in again as the same customer starts from an empty booking
    await page.goto('/login.html?next=booking.html');
    await page.fill('#login-identifier', me.phone);
    await page.fill('#login-password', me.password);
    await page.click('#login-form button[type=submit]');
    await expect(page).toHaveURL(/booking\.html/);
    await expect(page.locator('#booking-selection-count')).toContainText('0');
    await expect(page.locator('#booking-note')).toHaveValue('');
  });
});
