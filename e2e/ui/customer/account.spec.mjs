// Customer web: account page (account.html): tabs, health record versions, reschedule, cancel, isolation.
// Every state-changing test works on its own freshly registered customer.
import { test, expect } from '../../fixtures.mjs';
import { API_URL } from '../../playwright.config.mjs';
import { apiRegister, signIn, customerApi, freeSlot, expectClickable } from '../../lib/customer.mjs';

const SVC = 8;        // สระไดร์, 30 min, category 4 (T03 + all-purpose tables)
const STYLIST = 3;    // ช่างแนน
const local = (s) => `${s.date}T${s.time}:00`;
const stamp = (id, db) => db.query(`SELECT to_char(appointment_time,'YYYY-MM-DD HH24:MI') AS at, status, staff_id FROM appointments WHERE appointment_id=$1`, [id]).then((r) => r.rows[0]);

/** n distinct free 30-minute slots (computed before anything is booked) */
async function slots(db, n, opts = {}) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(await freeSlot(db, { minutes: 30, skip: i, ...opts }));
  return out;
}
async function book(own, slot, extra = {}) {
  const res = await own.post('/api/me/appointments', { data: { service_ids: [SVC], appointment_time: local(slot), ...extra } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).appointment_id;
}
async function openTab(page, key) {
  const tab = page.locator(`#tab-${key}`);
  if (await tab.isVisible()) await tab.click(); else await page.selectOption('#account-mobile-nav', key);
  await expect(page.locator(`#panel-${key}`)).toBeVisible();
}
async function setup({ api, playwright, page }) {
  const me = await apiRegister(await api('anon'));
  const own = await customerApi(playwright, API_URL, me.session);
  await signIn(page, me.session);
  return { me, own };
}

test.describe('customer account @customer', () => {
  test.describe('tabs', () => {
    test.use({ role: 'customer' });
    test('all 4 tabs open and show their own content', async ({ page }) => {
      await page.goto('/account.html');
      await expect(page.locator('#member-name')).not.toBeEmpty();
      for (const [key, heading] of [['profile', null], ['bookings', 'การจองของฉัน'], ['service-history', null], ['vouchers', null]]) {
        await openTab(page, key);
        for (const other of ['profile', 'bookings', 'service-history', 'vouchers'].filter((k) => k !== key)) {
          await expect(page.locator(`#panel-${other}`)).toBeHidden();
        }
        if (heading) await expect(page.locator(`#panel-${key} h1`)).toHaveText(heading);
      }
      await expectClickable(page, page.locator('#logout-btn'), 'ออกจากระบบ');
    });
  });

  test('editing health data adds a new version and keeps the old one', async ({ page, db, api, playwright }) => {
    const { me, own } = await setup({ api, playwright, page });
    await page.goto('/account.html');
    const before = await db.query('SELECT record_id, answers, source FROM customer_health_records WHERE customer_id=$1 ORDER BY record_id', [me.customerId]);
    expect(before.rows).toHaveLength(1);

    await page.locator('#profile-health summary').click();
    await page.getByRole('button', { name: /แก้ไขข้อมูลสุขภาพ|กรอกข้อมูลสุขภาพ/ }).click();
    await page.fill('#health', 'ไทรอยด์เป็นพิษ');
    await page.check('input[name="healthConsent"]');
    const save = page.locator('#profile-health .profile-save');
    await expectClickable(page, save, 'บันทึก');
    await save.click();
    await expect(page.locator('#profile-status')).toContainText('บันทึกข้อมูลสุขภาพเรียบร้อย');
    await expect(page.locator('#profile-health')).toContainText('ไทรอยด์เป็นพิษ');

    const after = await db.query('SELECT record_id, answers, source FROM customer_health_records WHERE customer_id=$1 ORDER BY record_id', [me.customerId]);
    expect(after.rows).toHaveLength(2);
    expect(after.rows[0]).toEqual(before.rows[0]);                         // old version untouched
    expect(after.rows[1].answers.conditions).toBe('ไทรอยด์เป็นพิษ');
    expect(after.rows[1].source).toBe('account');
    await own.dispose();
  });

  test('rescheduling to a free time changes appointment_time (status goes back to PENDING)', async ({ page, db, api, playwright }) => {
    const { me, own } = await setup({ api, playwright, page });
    const [s1, s2] = await slots(db, 2);
    const id = await book(own, s1);
    await page.goto('/account.html#bookings');
    const item = page.locator(`.account-request-item[data-appointment-id="${id}"]`);
    await expect(item).toBeVisible();
    await item.getByRole('button', { name: 'เลื่อนนัด' }).click();
    await page.fill(`#reschedule-date-${id}`, s2.date);
    await page.locator(`#reschedule-date-${id}`).dispatchEvent('change');
    await expect(page.locator(`#reschedule-time-${id} option[value="${s2.time}"]`)).toBeEnabled();
    await page.selectOption(`#reschedule-time-${id}`, s2.time);
    await expect(item.locator('.seat-auto')).toBeEnabled();
    const confirm = item.getByRole('button', { name: 'ยืนยันเลื่อนนัด' });
    await expectClickable(page, confirm, 'ยืนยันเลื่อนนัด');
    await confirm.click();
    await expect(item.locator('.account-reschedule')).toHaveCount(0);
    expect(await stamp(id, db)).toMatchObject({ at: `${s2.date} ${s2.time}`, status: 'PENDING' });
    await expect(item).toContainText('รอร้านยืนยัน');
    await own.dispose();
  });

  test('rescheduling to a time the stylist is busy is blocked with a message (UI marks it, server refuses)', async ({ page, db, api, playwright }) => {
    const { me, own } = await setup({ api, playwright, page });
    const [busy, mine] = await slots(db, 2, { staffId: STYLIST });
    const other = await apiRegister(await api('anon'));
    const otherApi = await customerApi(playwright, API_URL, other.session);
    await book(otherApi, busy, { staff_id: STYLIST });                      // stylist taken at `busy`
    const id = await book(own, mine, { staff_id: STYLIST });
    const otherId = (await db.query('SELECT appointment_id FROM appointments WHERE customer_id=$1', [other.customerId])).rows[0].appointment_id;
    try {
      await page.goto('/account.html#bookings');
      const item = page.locator(`.account-request-item[data-appointment-id="${id}"]`);
      await item.getByRole('button', { name: 'เลื่อนนัด' }).click();
      await page.fill(`#reschedule-date-${id}`, busy.date);
      await page.locator(`#reschedule-date-${id}`).dispatchEvent('change');
      const option = page.locator(`#reschedule-time-${id} option[value="${busy.time}"]`);
      await expect(option).toHaveText(`${busy.time} (ไม่ว่าง)`);
      await expect(option).toBeDisabled();

      // a stale page / hand-made request: the server must still refuse and say why
      const res = await own.patch(`/api/me/appointments/${id}`, { data: { appointment_time: local(busy) } });
      expect(res.status()).toBe(409);
      expect((await res.json()).error.message).toMatch(/ช่าง/);
      expect((await stamp(id, db)).at).toBe(`${mine.date} ${mine.time}`);
    } finally {
      // give the fixed stylist's slots back: every run books two of them and the suite keeps its data
      await own.post(`/api/me/appointments/${id}/cancel`);
      await otherApi.post(`/api/me/appointments/${otherId}/cancel`);
      await own.dispose(); await otherApi.dispose();
    }
  });

  test('cancelling an appointment sets CANCELLED and removes its actions from the list', async ({ page, db, api, playwright }) => {
    const { me, own } = await setup({ api, playwright, page });
    const [s1] = await slots(db, 1);
    const id = await book(own, s1);
    await page.goto('/account.html#bookings');
    const item = page.locator(`.account-request-item[data-appointment-id="${id}"]`);
    await expect(item.getByRole('button', { name: 'เลื่อนนัด' })).toBeVisible();
    const cancel = item.getByRole('button', { name: 'ยกเลิก', exact: true });
    await expectClickable(page, cancel, 'ยกเลิกนัด');
    await cancel.click();
    await expectClickable(page, page.locator('#cancel-confirm'), 'ยืนยันยกเลิก');
    await page.locator('#cancel-confirm').click();
    await expect(item.locator('.account-request-status')).toHaveText('ยกเลิกแล้ว');
    await expect(item.getByRole('button', { name: 'เลื่อนนัด' })).toHaveCount(0);
    await expect(item.getByRole('button', { name: 'ยกเลิก', exact: true })).toHaveCount(0);
    expect((await stamp(id, db)).status).toBe('CANCELLED');
    await own.dispose();
  });

  test('an open reschedule form for appointment A survives cancelling appointment B (13 Dec fix)', async ({ page, db, api, playwright }) => {
    const { me, own } = await setup({ api, playwright, page });
    const [s1, s2] = await slots(db, 2);
    const a = await book(own, s1), b = await book(own, s2);
    await page.goto('/account.html#bookings');
    const itemA = page.locator(`.account-request-item[data-appointment-id="${a}"]`);
    const itemB = page.locator(`.account-request-item[data-appointment-id="${b}"]`);
    await itemA.getByRole('button', { name: 'เลื่อนนัด' }).click();
    await page.fill(`#reschedule-date-${a}`, s2.date);
    await expect(itemA.locator('.account-reschedule')).toBeVisible();

    await itemB.getByRole('button', { name: 'ยกเลิก', exact: true }).click();
    await page.locator('#cancel-confirm').click();
    await expect(itemB.locator('.account-request-status')).toHaveText('ยกเลิกแล้ว');
    await expect(page.locator(`.account-request-item[data-appointment-id="${a}"] .account-reschedule`), 'form A still open').toBeVisible();
    await expect(page.locator(`#reschedule-date-${a}`)).toHaveValue(s2.date);   // and keeps what was typed
    expect((await stamp(a, db)).status).toBe('PENDING');
    await own.dispose();
  });

  test('customer A cannot reschedule, cancel or list tables of customer B\'s appointment', async ({ db, api, playwright }) => {
    const anon = await api('anon');
    const a = await apiRegister(anon), b = await apiRegister(anon);
    const ownA = await customerApi(playwright, API_URL, a.session);
    const ownB = await customerApi(playwright, API_URL, b.session);
    const [s1, s2] = await slots(db, 2);
    const idB = await book(ownB, s1);
    const before = await stamp(idB, db);

    const patch = await ownA.patch(`/api/me/appointments/${idB}`, { data: { appointment_time: local(s2) } });
    expect([403, 404], `PATCH foreign appointment -> ${patch.status()}`).toContain(patch.status());
    const tables = await ownA.get(`/api/me/appointments/${idB}/tables?date=${s2.date}&time=${s2.time}`);
    expect([403, 404], `GET foreign tables -> ${tables.status()}`).toContain(tables.status());
    const cancel = await ownA.post(`/api/me/appointments/${idB}/cancel`);
    expect(cancel.status(), 'cancel foreign appointment is refused').toBeGreaterThanOrEqual(400);
    expect(cancel.status()).toBeLessThan(500);
    expect(await stamp(idB, db)).toEqual(before);                           // nothing changed
    await ownA.dispose(); await ownB.dispose();
  });
});
