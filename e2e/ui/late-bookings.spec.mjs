// Booked customer arrives / is late / does not come (23 Dec 2026): one tap to seat them, 15 and 30 minute warnings, no automatic cancel.
import { test, expect } from '../fixtures.mjs';
import { cleanSession, newCustomer, pickFreeTable, reapTestSessions, roleCtx } from './manager/helpers.mjs';

const justAfterMidnight = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok' }) < '00:50'; // "x minutes ago" must still be today
const opened = [];
const booked = [];

test.describe('booked customers @staff', () => {
  test.use({ role: 'staff' });
  test.beforeEach(async ({ api, db }) => {
    test.skip(justAfterMidnight(), 'just after midnight');
    await reapTestSessions(await api('manager'), db);
  });
  // leave no session or booking behind: a waiting booking keeps its table "busy" for the specs that run next
  test.afterEach(async ({ playwright, db }) => {
    if (opened.length) {
      const m = await roleCtx(playwright, 'manager');
      for (const id of opened.splice(0)) await cleanSession(m, id);
      await m.dispose();
    }
    await db.query(`UPDATE appointments SET status='CANCELLED' WHERE appointment_id = ANY($1::int[])`, [booked.splice(0)]);
  });

  async function booking(api, db, label, minutesLate) {
    const c = await newCustomer(api, { label });
    const table = await pickFreeTable(db);
    await db.query(`UPDATE appointments SET table_number=NULL WHERE table_number=$1 AND appointment_time::date=CURRENT_DATE`, [table]); // only this booking on the table
    const { rows: [a] } = await db.query(
      `INSERT INTO appointments (customer_id, service_id, staff_id, appointment_time, status, table_number)
       VALUES ($1, 8, (SELECT staff_id FROM staff WHERE staff_name='ช่างฝน'), LOCALTIMESTAMP - make_interval(mins => $2), 'CONFIRMED', $3) RETURNING appointment_id, staff_id`, [c.customerId, minutesLate, table]);
    booked.push(a.appointment_id);
    return { ...c, table, id: a.appointment_id, staffId: a.staff_id, status: async () => (await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [a.appointment_id])).rows[0].status };
  }
  const card = (page, b) => page.getByRole('button', { name: new RegExp(`^${b.table}`) });

  test('the booked name is on the open-table box: one tap opens the table for that customer and their stylist', async ({ page, api, db }) => {
    const b = await booking(api, db, 'มาแล้ว', 2);
    await page.goto('/tables');
    await expect(card(page, b)).not.toContainText('สาย');
    await card(page, b).click();
    const box = page.getByRole('region', { name: `นัดของ ${b.name}` });
    await expect(box).toContainText('โต๊ะนี้มีนัด'); await expect(box).toContainText('ช่างฝน');
    await box.getByRole('button', { name: /^ลูกค้ามาแล้ว เปิดโต๊ะ/ }).click();
    await page.waitForURL(/\/sessions\/\d+$/);
    const id = Number(page.url().match(/(\d+)$/)[1]); opened.push(id);
    const { rows: [s] } = await db.query('SELECT customer_id, staff_id, appointment_id, table_number FROM service_sessions WHERE session_id=$1', [id]);
    expect(s).toEqual({ customer_id: b.customerId, staff_id: b.staffId, appointment_id: b.id, table_number: b.table });
    expect(await b.status()).toBe('IN_SERVICE');
  });

  test('a stylist picked on one table is not carried to the next table that is opened @CR-24DEC', async ({ page, api, db }) => {
    const b = await booking(api, db, 'ช่างไม่ค้าง', 2);
    const { rows: [other] } = await db.query(
      `SELECT table_number FROM salon_tables t WHERE table_number <> $1 AND NOT is_reserved AND NOT EXISTS (SELECT 1 FROM service_sessions s WHERE s.table_number=t.table_number AND s.status='OPEN') ORDER BY 1 LIMIT 1`, [b.table]);
    await page.goto('/tables');
    await page.getByRole('button', { name: new RegExp(`^${other.table_number}`) }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('ช่างผู้รับผิดชอบ').selectOption({ label: 'ช่างบอส' });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await card(page, b).click();
    await expect(dialog.getByLabel('ช่างผู้รับผิดชอบ').locator('option:checked')).not.toHaveText('ช่างบอส');
    await page.getByRole('region', { name: `นัดของ ${b.name}` }).getByRole('button', { name: /^ลูกค้ามาแล้ว เปิดโต๊ะ/ }).click();
    await page.waitForURL(/\/sessions\/\d+$/);
    const id = Number(page.url().match(/(\d+)$/)[1]); opened.push(id);
    expect((await db.query('SELECT staff_id FROM service_sessions WHERE session_id=$1', [id])).rows[0].staff_id).toBe(b.staffId);
  });

  test('a walk-in on a table with a booking is not mixed up with the booked customer', async ({ page, api, db }) => {
    const b = await booking(api, db, 'เจ้าของนัด', 2);
    const walkIn = await newCustomer(api, { label: 'วอล์กอิน' });
    await page.goto('/tables'); await card(page, b).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('หรือเลือกลูกค้าคนอื่น')).toBeVisible();
    await dialog.getByLabel('ค้นหาลูกค้า').fill(walkIn.phone);
    await dialog.getByRole('button', { name: new RegExp(walkIn.phone) }).click();
    await dialog.getByRole('button', { name: 'เปิด Session บริการ' }).click();
    await page.waitForURL(/\/sessions\/\d+$/);
    const id = Number(page.url().match(/(\d+)$/)[1]); opened.push(id);
    expect((await db.query('SELECT customer_id, appointment_id FROM service_sessions WHERE session_id=$1', [id])).rows[0]).toEqual({ customer_id: walkIn.customerId, appointment_id: null });
    expect(await b.status()).toBe('CONFIRMED');
  });

  test('15 minutes late: orange with a call link, and staff can move the time', async ({ page, api, db, guard }) => {
    guard.allow(/status of 400/); // the 03:00 attempt below is refused on purpose
    const b = await booking(api, db, 'สายสิบห้า', 20);
    await page.goto('/tables');
    await expect(card(page, b)).toContainText('สาย 20 นาที');
    await page.goto('/appointments');
    const row = page.getByRole('row').filter({ hasText: b.phone });
    await expect(row).toContainText(/สาย 2\d นาที/);
    await expect(row.getByRole('link', { name: `โทร ${b.phone}` })).toHaveAttribute('href', `tel:${b.phone}`);
    await expect(row.getByRole('button', { name: 'ลูกค้าไม่มา?' })).toHaveCount(0);
    await row.getByRole('button', { name: 'เลื่อนเวลา' }).click();
    const d = page.getByRole('dialog', { name: 'เลื่อนเวลานัด' });
    const { rows: [{ day }] } = await db.query(`SELECT to_char(d, 'YYYY-MM-DD') AS day FROM generate_series(CURRENT_DATE + 50, CURRENT_DATE + 57, '1 day') d WHERE extract(dow FROM d) = 2`);
    await d.getByLabel('วันที่ใหม่').fill(day); await d.getByLabel('เวลาใหม่').fill('03:00');
    await d.getByRole('button', { name: 'บันทึกเวลาใหม่' }).click();
    await expect(d.getByRole('alert')).toContainText('ร้านรับนัด'); // outside opening hours: says why, keeps the form
    await d.getByLabel('เวลาใหม่').fill('14:00');
    await d.getByRole('button', { name: 'บันทึกเวลาใหม่' }).click();
    await expect(d).toBeHidden(); await expect(row).toHaveCount(0);
    expect((await db.query(`SELECT to_char(appointment_time, 'YYYY-MM-DD HH24:MI') AS at FROM appointments WHERE appointment_id=$1`, [b.id])).rows[0].at).toBe(`${day} 14:00`);
  });

  test('30 minutes late: staff choose; waiting changes nothing, "no-show" is kept in the history, and the customer can still be seated later', async ({ page, api, db }) => {
    const b = await booking(api, db, 'ไม่มา', 40);
    await page.goto('/tables');
    await card(page, b).click();
    await page.getByRole('button', { name: 'ลูกค้าไม่มา?' }).click();
    const d = page.getByRole('dialog', { name: 'ลูกค้ายังไม่มา' });
    await d.getByRole('button', { name: 'รอต่อ' }).click();
    await expect(d).toBeHidden(); expect(await b.status()).toBe('CONFIRMED');
    await page.getByRole('button', { name: 'ลูกค้าไม่มา?' }).click();
    await d.getByRole('button', { name: 'ไม่มาตามนัด' }).click();
    await expect(page.getByText('บันทึกว่าไม่มาตามนัดแล้ว')).toBeVisible();
    await expect(page.getByRole('region', { name: `นัดของ ${b.name}` })).toHaveCount(0);
    expect(await b.status()).toBe('NO_SHOW');
    await page.goto(`/customers/${b.customerId}`);
    await expect(page.getByRole('note').filter({ hasText: 'เคยไม่มาตามนัด 1 ครั้ง' })).toBeVisible();
    await page.goto('/appointments');
    const row = page.getByRole('row').filter({ hasText: b.phone });
    await expect(row).toContainText('ไม่มาตามนัด');
    await row.getByRole('button', { name: 'กดผิด แก้กลับ' }).click();
    await expect(row).toContainText('ยืนยันแล้ว');
    await db.query(`UPDATE appointments SET status='NO_SHOW' WHERE appointment_id=$1`, [b.id]);
    await page.reload();
    await row.getByRole('button', { name: 'เริ่มบริการ' }).click();
    await page.getByRole('dialog', { name: /^เริ่มบริการ/ }).getByRole('button', { name: 'เปิด Session' }).click();
    await page.waitForURL(/\/sessions\/\d+$/);
    opened.push(Number(page.url().match(/(\d+)$/)[1]));
    expect(await b.status()).toBe('IN_SERVICE');
  });
});
