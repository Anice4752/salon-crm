// เว็บลูกค้าบนมือถือ เมื่อลูกค้ากดซ้ำ เปิดค้าง เปิดสองแท็บ หรือเครื่องตั้งค่าแปลก
import { test, expect } from '../fixtures.mjs';
import { uniquePhone } from '../lib/accounts.mjs';
import { apiRegister, customerApi, freeSlot, signIn, AUTH_KEY, PASSWORD } from '../lib/customer.mjs';
import { API_URL } from '../playwright.config.mjs';

const slow = (page, ms = 1200) => page.route('**/api/**', async (r) => { if (r.request().method() !== 'GET') await new Promise((ok) => setTimeout(ok, ms)); await r.fallback(); });
const setup = async ({ api, playwright, page, guard }, name = 'ทดสอบ พลาด') => { const me = await apiRegister(await api('anon'), { name }); const own = await customerApi(playwright, API_URL, me.session, { entries: guard.entries }); if (page) await signIn(page, me.session); return { me, own }; };
const book = async (own, s) => { const r = await own.post('/api/me/appointments', { data: { service_ids: [4], appointment_time: `${s.date}T${s.time}:00`, table_mode: 'auto' } }); const t = await r.text(); expect(r.status(), t).toBe(201); return JSON.parse(t).appointment_id; };
const toForm = async (page, slot) => { await page.goto('/booking.html'); await page.locator('.booking-service-card[data-service-id="4"]').click(); await page.fill('#date', slot.date); await page.locator('#date').dispatchEvent('change'); await expect(page.locator(`#time option[value="${slot.time}"]`)).toBeEnabled(); await page.selectOption('#time', slot.time); };
const status = async (db, id) => (await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [id])).rows[0].status;

for (const [id, how, f] of [['C01', 'ขีด', (p) => `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`], ['C02', '+66', (p) => `+66${p.slice(1)}`], ['C03', 'เลขไทย', (p) => p.replace(/\d/g, (d) => '๐๑๒๓๔๕๖๗๘๙'[d])], ['C04', 'เว้นวรรคท้าย', (p) => `${p} `]]) {
  test(`${id} ล็อกอินด้วยเบอร์แบบ ${how}`, async ({ page, api, guard }) => {
    guard.allow(/status of 40[01]/); const me = await apiRegister(await api('anon')); await page.goto('/login.html'); await page.fill('#login-identifier', f(me.phone)); await page.fill('#login-password', PASSWORD); await page.locator('#login-form button[type=submit]').click(); await page.waitForTimeout(1500);
    expect(await page.evaluate((k) => Boolean(localStorage.getItem(k)), AUTH_KEY), await page.locator('#login-status').innerText({ timeout: 500 }).catch(() => '')).toBe(true);
  });
}
test('C05 กดยกเลิกนัดรัว ๆ ตอนเน็ตช้า: ส่งครั้งเดียว และปุ่มบอกว่ากำลังทำ', async ({ page, api, db, playwright, guard }) => {
  const { own } = await setup({ api, playwright, page, guard }); const id = await book(own, await freeSlot(db, { minutes: 60, skip: 5 })); await page.goto('/account.html#bookings');
  await page.locator(`.account-request-item[data-appointment-id="${id}"]`).getByRole('button', { name: 'ยกเลิก', exact: true }).click(); await slow(page); const w = []; page.on('request', (r) => { if (/\/cancel$/.test(r.url()) && r.method() === 'POST') w.push(r.url()); });
  const b = page.locator('#cancel-confirm'); await b.click(); await page.waitForTimeout(300); const busy = (await b.isDisabled()) || /กำลัง/.test(await b.innerText()); await b.click({ force: true, timeout: 500 }).catch(() => {}); await page.waitForTimeout(2500);
  expect.soft(w).toHaveLength(1); expect.soft(busy).toBe(true); expect(await status(db, id)).toBe('CANCELLED');
});
test('C06 หน้าบัญชีเปิดค้าง ร้านเริ่มบริการแล้ว ลูกค้ากดยกเลิก: นัดต้องไม่ถูกยกเลิก และบอกเหตุผล', async ({ page, api, db, playwright, guard }) => {
  guard.allow(/status of 4\d\d/); const { own } = await setup({ api, playwright, page, guard }); const id = await book(own, await freeSlot(db, { minutes: 60, skip: 6 })); await page.goto('/account.html#bookings'); const item = page.locator(`.account-request-item[data-appointment-id="${id}"]`); await expect(item).toBeVisible();
  await db.query(`UPDATE appointments SET status='IN_SERVICE' WHERE appointment_id=$1`, [id]); await item.getByRole('button', { name: 'ยกเลิก', exact: true }).click(); await page.locator('#cancel-confirm').click(); await page.waitForTimeout(1200);
  expect.soft(await status(db, id)).toBe('IN_SERVICE'); expect((await page.locator('#cancel-dialog-error').innerText()).trim()).not.toBe(''); await db.query(`UPDATE appointments SET status='CANCELLED' WHERE appointment_id=$1`, [id]);
});
test('C07 เปิดสองแท็บ: ออกจากระบบในแท็บหนึ่ง อีกแท็บกดจอง ต้องพาไปล็อกอินโดยของที่เลือกไม่หาย', async ({ page, context, api, db, playwright, guard }) => {
  guard.allow(/status of 401/); await setup({ api, playwright, page, guard }); const slot = await freeSlot(db, { minutes: 60, skip: 7 }); await toForm(page, slot); await page.locator('.seat-auto').click();
  const b = await context.newPage(); await b.goto('/about.html'); await b.evaluate((k) => localStorage.removeItem(k), AUTH_KEY); await page.locator('#booking-form button[type=submit]').click(); await page.waitForTimeout(1500);
  if (/summary/.test(page.url())) { console.log('C07', (await page.locator('main').innerText()).slice(0, 300).replace(/\n+/g, ' | ')); await page.locator('#confirm-booking').click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(1500); } expect(page.url()).toMatch(/login/);
});
test('C08 เวลาที่เลือกไว้ถูกคนอื่นจองไปก่อนกดยืนยัน: บอกชัด และกลับไปเลือกเวลาใหม่ได้', async ({ page, api, db, playwright, guard }) => {
  guard.allow(/status of 409/); await setup({ api, playwright, page, guard }); const other = await setup({ api, playwright, guard }, 'ทดสอบ ตัดหน้า'); const slot = await freeSlot(db, { minutes: 60, staffId: 3, skip: 2 }); await toForm(page, slot); await page.selectOption('#stylist', '3'); await page.selectOption('#time', slot.time); await page.locator('.seat-auto').click(); await page.locator('#booking-form button[type=submit]').click(); await expect(page).toHaveURL(/summary/);
  const r = await other.own.post('/api/me/appointments', { data: { service_ids: [4], staff_id: 3, appointment_time: `${slot.date}T${slot.time}:00`, table_mode: 'auto' } }); expect(r.status()).toBe(201); await page.locator('#confirm-booking').click(); await page.waitForTimeout(1500);
  const text = await page.locator('main').innerText(); console.log('C08', text.match(/[^\n]*(ไม่ว่าง|มีคิว|ถูกจอง)[^\n]*/g)?.slice(0, 3)); expect(text).toMatch(/ไม่ว่าง|มีคิว|ถูกจอง/); await expect(page.getByRole('link', { name: /แก้ไข|เลือกเวลา|กลับ/ }).or(page.getByRole('button', { name: /แก้ไข|เลือกเวลา|กลับ/ })).first()).toBeVisible();
});
test('C09 โทรศัพท์ตั้งเขตเวลาอื่น (โตเกียว): เวลานัดในบัญชีเป็นเวลาไทย', async ({ browser, api, db, playwright, guard, baseURL }) => {
  const { me, own } = await setup({ api, playwright, guard }); const s = await freeSlot(db, { minutes: 60, skip: 8 }); const id = await book(own, s); const ctx = await browser.newContext({ baseURL, timezoneId: 'Asia/Tokyo', locale: 'th-TH' }); const p = await ctx.newPage(); await signIn(p, me.session); await p.goto('/account.html#bookings'); const it = p.locator(`.account-request-item[data-appointment-id="${id}"]`); await expect(it).toBeVisible(); const t = await it.innerText(); await ctx.close(); expect(t).toContain(s.time);
});
test('C10 จองปี พ.ศ. หรือไกล 10 ปีบนหน้าเว็บ: เลือกไม่ได้', async ({ page, api, playwright, guard }) => {
  await setup({ api, playwright, page, guard }); await page.goto('/booking.html'); await expect(page.locator('.booking-service-card').first()).toBeVisible(); await page.locator('.booking-service-card[data-service-id="4"]').click(); const y = new Date().getFullYear();
  for (const d of [`${y + 543}-01-06`, `${y + 10}-01-09`]) { await page.fill('#date', d); await page.locator('#date').dispatchEvent('change'); await page.waitForTimeout(700); const ok = await page.evaluate(() => document.querySelector('#date').checkValidity() && [...document.querySelectorAll('#time option')].some((o) => o.value && !o.disabled)); expect.soft(ok, `${d} เลือกเวลาได้`).toBe(false); }
});
test('C11 จองวันเดียวกันสองนัดคนละเวลา และกดจองซ้ำเวลาเดิม: ไม่เกิดนัดซ้อน', async ({ api, db, playwright, guard }) => {
  const { me, own } = await setup({ api, playwright, guard }); const s = await freeSlot(db, { minutes: 60, skip: 9 }); await book(own, s); const r = await Promise.all([1, 2, 3].map(() => own.post('/api/me/appointments', { data: { service_ids: [4], appointment_time: `${s.date}T${s.time}:00`, table_mode: 'auto' } }))); expect(r.map((x) => x.status())).toEqual([409, 409, 409]); expect((await db.query('SELECT 1 FROM appointments WHERE customer_id=$1', [me.customerId])).rowCount).toBe(1);
});
test('C12 เบราว์เซอร์ปิดการจำข้อมูล (โหมดส่วนตัวเข้มงวด): หน้าเว็บยังเปิดและเห็นบริการ', async ({ page }) => {
  await page.addInitScript(() => { const no = () => { throw new DOMException('denied', 'SecurityError'); }; Object.defineProperty(window, 'localStorage', { get: no }); Object.defineProperty(window, 'sessionStorage', { get: no }); });
  await page.goto('/services.html'); await page.waitForTimeout(1500); expect.soft((await page.locator('main').innerText()).includes('ตัดผม'), 'เมนูบริการ').toBe(true); await page.goto('/booking.html'); await page.waitForTimeout(1500); expect(await page.locator('.booking-service-card').count()).toBeGreaterThan(0);
});
test('C13 สมัครสมาชิกแล้วดับเบิลคลิกปุ่มสุดท้ายตอนเน็ตช้า: สมัครครั้งเดียว ไม่ขึ้นว่าเบอร์ซ้ำ', async ({ page, db }) => {
  const p = uniquePhone(); await page.goto('/register.html'); for (const [k, v] of [['#first-name', 'ทดสอบ'], ['#last-name', 'ดับเบิล'], ['#phone', p], ['#register-email', `${p}@example.test`], ['#password', PASSWORD], ['#password-confirm', PASSWORD]]) await page.fill(k, v);
  await page.click('#registration-next'); await expect(page.locator('#registration-health')).toBeVisible(); await page.click('#registration-next'); await expect(page.locator('#registration-confirm')).toBeVisible(); await page.check('input[name="mediaConsent"][value="anonymous"]'); await page.check('input[name="consent"]'); await slow(page); await page.locator('#registration-submit').dblclick(); await page.waitForURL(/account\.html/); expect((await db.query('SELECT 1 FROM customers WHERE phone=$1', [p])).rowCount).toBe(1);
});
test('C14 ทุกหน้าลูกค้าบนจอ 320px และตัวอักษรใหญ่ 22px ไม่ล้นออกข้าง', async ({ page, api, playwright, guard }) => {
  await setup({ api, playwright, page, guard }); for (const [w, font] of [[320, 16], [390, 22]]) { await page.setViewportSize({ width: w, height: 700 }); for (const u of ['index', 'services', 'about', 'gift-voucher', 'login', 'register', 'booking', 'account']) { const r = await page.goto(`/${u}.html`); if (r.status() === 404) continue; await page.addStyleTag({ content: `html{font-size:${font}px !important}` }); await page.waitForTimeout(350); const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); expect.soft(o, `${u} ${w}px/${font}px ล้น ${o}`).toBeLessThanOrEqual(1); } }
});
