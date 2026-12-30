// Booking a table from the tables page is a real appointment: name and time on the card, gone by itself when seated or cancelled (30 Dec 2026).
import { test, expect } from '../fixtures.mjs';
import { cleanSession, newCustomer, pickFreeTable, reapTestSessions, roleCtx } from './manager/helpers.mjs';

const hhmm = (mins = 0) => new Date(Date.now() + mins * 60000).toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });
const opened = [];
const people = [];

test.describe('booking a table @staff', () => {
  test.use({ role: 'staff' });
  test.beforeEach(async ({ api, db }) => { await reapTestSessions(await api('manager'), db); });
  test.afterEach(async ({ playwright, db }) => {
    if (opened.length) {
      const m = await roleCtx(playwright, 'manager');
      for (const id of opened.splice(0)) await cleanSession(m, id);
      await m.dispose();
    }
    await db.query(`UPDATE appointments SET status='CANCELLED' WHERE customer_id = ANY($1::int[]) AND status IN ('PENDING','CONFIRMED','IN_SERVICE')`, [people.splice(0)]);
  });
  const person = async (api, label) => { const c = await newCustomer(api, { label }); people.push(c.customerId); return c; };
  const card = (page, table) => page.getByRole('button', { name: new RegExp(`^${table}(?!\\d)`) });
  const insert = async (db, c, table, mins) => (await db.query(
    `INSERT INTO appointments (customer_id, appointment_time, status, table_number) VALUES ($1, LOCALTIMESTAMP + make_interval(mins => $2), 'CONFIRMED', $3) RETURNING appointment_id`, [c.customerId, mins, table])).rows[0].appointment_id;

  test('book on the tables page: the card shows who and when, one tap seats them, and nothing is left behind', async ({ page, api, db }) => {
    test.skip(hhmm() < '13:00' || hhmm() > '18:20', 'needs shop hours for a booking later today');
    const c = await person(api, 'จองหน้าโต๊ะ'); const table = await pickFreeTable(db);
    await page.goto('/tables'); await card(page, table).click();
    const d = page.getByRole('dialog', { name: `โต๊ะ ${table}` });
    await expect(d.getByRole('button', { name: 'จองโต๊ะ', exact: true })).toBeDisabled();
    await expect(d.getByText('เลือกลูกค้าก่อน จึงจะจองโต๊ะได้')).toBeVisible();
    await d.getByLabel('ค้นหาลูกค้า').fill(c.phone);
    await d.getByRole('button', { name: new RegExp(c.phone) }).click();
    await d.getByLabel('หรือจองโต๊ะไว้วันนี้ เวลา').fill(hhmm(-5));
    await expect(d.getByText('เลือกเวลาหลังจากนี้')).toBeVisible();
    const at = hhmm(40);
    await d.getByLabel('หรือจองโต๊ะไว้วันนี้ เวลา').fill(at);
    await d.getByRole('button', { name: 'จองโต๊ะ', exact: true }).click();
    await expect(d).toBeHidden();
    await expect(card(page, table)).toContainText(c.name); await expect(card(page, table)).toContainText(`จองไว้ ${at} น.`);
    const { rows } = await db.query(`SELECT to_char(appointment_time,'HH24:MI') AS at, table_number, status FROM appointments WHERE customer_id=$1`, [c.customerId]);
    expect(rows).toEqual([{ at, table_number: table, status: 'CONFIRMED' }]);
    await card(page, table).click();
    await page.getByRole('region', { name: `นัดของ ${c.name}` }).getByRole('button', { name: /^ลูกค้ามาแล้ว เปิดโต๊ะ/ }).click();
    await page.waitForURL(/\/sessions\/\d+$/);
    const id = Number(page.url().match(/(\d+)$/)[1]); opened.push(id);
    await page.goto('/tables');
    await expect(card(page, table)).toContainText('กำลังบริการ'); await expect(card(page, table)).toContainText(c.name);
    await expect(card(page, table)).not.toContainText('จองไว้');
  });

  test('a booking can be cancelled from the table, which is free again at once', async ({ page, api, db }) => {
    test.skip(hhmm() > '23:20' || hhmm() < '00:10', 'must stay the same day');
    const c = await person(api, 'ยกเลิกหน้าโต๊ะ'); const table = await pickFreeTable(db);
    const id = await insert(db, c, table, 20);
    await page.goto('/tables');
    await expect(card(page, table)).toContainText(c.name);
    await card(page, table).click();
    await page.getByRole('button', { name: `ยกเลิกนัด: ${c.name}` }).click();
    await page.getByRole('dialog', { name: 'ยกเลิกนัด?' }).getByRole('button', { name: 'ยกเลิกนัด', exact: true }).click();
    await expect(page.getByRole('region', { name: `นัดของ ${c.name}` })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(card(page, table)).toContainText('ว่าง'); await expect(card(page, table)).not.toContainText(c.name);
    expect((await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [id])).rows[0].status).toBe('CANCELLED');
  });

  test('a booking without a table is listed on the tables page', async ({ page, api, db }) => {
    test.skip(hhmm() > '23:20' || hhmm() < '00:10', 'must stay the same day');
    const c = await person(api, 'ไม่มีโต๊ะ');
    await insert(db, c, null, 20);
    await page.goto('/tables');
    const list = page.getByRole('region', { name: 'นัดวันนี้ที่ยังไม่จัดโต๊ะ' });
    await expect(list).toContainText(c.name);
    await list.getByRole('link', { name: 'ไปจัดโต๊ะที่คิวนัดหมาย' }).click();
    await expect(page).toHaveURL(/\/appointments$/);
  });
});
