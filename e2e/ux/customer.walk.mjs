// UX walk, customer jobs on a 390x844 phone: 1) book an appointment, 2) reschedule it.
// Starts where a real customer starts (the home page, not logged in) and logs in through the form.
import { test, expect } from '../fixtures.mjs';
import { apiRegister, freeSlot } from '../lib/customer.mjs';
import { walker } from './walk.mjs';

const SVC = { cut: 4, dry: 8 };

test.describe.serial('UX walk: customer @customer', () => {
  let me;
  let apptId;

  test('job 1: book an appointment from the home page (phone)', async ({ page, db, api, guard }) => {
    test.setTimeout(180_000);
    guard.allow(/status of 401/); // the anonymous home page probes /api/me
    me = await apiRegister(await api('anon'), { name: 'ทดสอบUX ลูกค้าจอง' });
    const slot = await freeSlot(db, { minutes: 75 });
    const w = walker(page, 'job1-customer-book');

    await page.goto('/index.html');
    w.screen('หน้าแรก');
    await w.shot('home');
    const book = page.getByRole('link', { name: /BOOK NOW|จอง/ }).first();
    await w.click(book, 'BOOK NOW on home');
    await page.waitForLoadState('networkidle');
    w.screen(new URL(page.url()).pathname);
    await w.shot('after-book-now');

    if (/login\.html/.test(page.url())) {
      await w.fill(page.locator('#login-identifier'), me.phone);
      await w.fill(page.locator('#login-password'), me.password);
      await w.shot('login-filled');
      await w.click(page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }), 'login');
      await page.waitForURL(/booking\.html/);
      w.screen('booking.html');
    }
    await expect(page.locator('.booking-service-card').first()).toBeVisible();
    await w.shot('booking-top', { full: false });
    await w.shot('booking-full', { full: true });

    await w.click(page.locator(`.booking-service-card[data-service-id="${SVC.cut}"]`), 'service ตัดผม+สระไดร์');
    await w.click(page.locator(`.booking-service-card[data-service-id="${SVC.dry}"]`), 'service สระไดร์');
    await w.shot('services-picked');
    await w.fill(page.locator('#date'), slot.date);
    await page.locator('#date').dispatchEvent('change');
    await expect(page.locator(`#time option[value="${slot.time}"]`)).toBeEnabled();
    await page.locator('#date').scrollIntoViewIfNeeded();
    await w.shot('date-picked');
    await w.select(page.locator('#time'), slot.time);
    await page.locator('#time').scrollIntoViewIfNeeded();
    await w.shot('time-picked');
    const auto = page.locator('.seat-auto');
    await expect(auto).toBeEnabled();
    await auto.scrollIntoViewIfNeeded();
    await w.shot('seat-picker');
    await w.click(auto, 'seat: ให้ร้านเลือก');
    const submit = page.locator('#booking-form button[type=submit]');
    await submit.scrollIntoViewIfNeeded();
    await w.shot('before-submit');
    await w.click(submit, 'ตรวจสอบรายละเอียด');
    await page.waitForURL(/booking-summary\.html/);
    w.screen('booking-summary.html');
    const t0 = Date.now();
    await w.shot('summary-first-paint', { full: false });
    await expect(page.locator('#booking-service')).not.toHaveText(/^\s*[—-]?\s*$/, { timeout: 20_000 });
    w.note(`summary filled in after ~${Date.now() - t0} ms (rows show "—" until then)`);
    await w.shot('summary', { full: true });
    await w.click(page.locator('#confirm-booking'), 'ยืนยันการจอง');
    await expect(page.locator('#confirmation-reference')).toContainText('เลขนัด #');
    w.screen('booking-summary.html (ส่งแล้ว)');
    await w.shot('sent', { full: true });

    const a = await db.query('SELECT appointment_id, status FROM appointments WHERE customer_id=$1', [me.customerId]);
    expect(a.rows).toHaveLength(1);
    apptId = a.rows[0].appointment_id;
    w.note(`status after booking: ${a.rows[0].status}`);
    // what does the customer see next? follow the obvious link to "my bookings"
    const mine = page.getByRole('link', { name: /การจองของฉัน|บัญชี|นัดของฉัน/ }).first();
    if (await mine.count()) {
      await w.click(mine, 'link to my bookings');
      await page.waitForLoadState('networkidle');
      w.screen(new URL(page.url()).pathname);
      await w.shot('my-bookings', { full: true });
    } else {
      w.note('no link from the sent summary to my bookings');
    }
    w.done();
  });

  test('job 2: reschedule the booking from the account page (phone)', async ({ page, db, api, guard }) => {
    test.setTimeout(180_000);
    guard.allow(/status of 401/);
    expect(apptId, 'job 1 must have booked first (serial walk)').toBeTruthy();
    const slot2 = await freeSlot(db, { minutes: 75, skip: 3 });
    const w = walker(page, 'job2-customer-reschedule');
    // the customer comes back later: open the home page, still logged in (localStorage kept from job 1? no:
    // a new test = new context, so log in again like a returning customer would)
    await page.goto('/index.html');
    w.screen('หน้าแรก');
    await w.shot('home');
    // look for the way into the account on a phone (menu / avatar)
    const menu = page.getByRole('button', { name: /เมนู|menu/i }).first();
    if (await menu.isVisible().catch(() => false)) {
      await w.click(menu, 'open menu (looking for "my bookings")');
      await page.waitForTimeout(1500); // let the slide-in finish
      await w.shot('menu-open');
      const items = await page.locator('nav a:visible, [role=dialog] a:visible').allTextContents();
      w.note(`menu links: ${items.map((t) => t.trim()).filter(Boolean).join(' | ')}`);
      await page.keyboard.press('Escape');
      if (await page.getByRole('button', { name: /ปิดเมนู/ }).isVisible().catch(() => false)) await page.getByRole('button', { name: /ปิดเมนู/ }).click();
      await page.waitForTimeout(800);
    }
    const loginLink = page.getByRole('banner').getByRole('link', { name: 'เข้าสู่ระบบ' });
    await w.click(loginLink, 'person icon (aria "เข้าสู่ระบบ") in the header');
    await page.waitForURL(/login\.html|account\.html/);
    w.screen(new URL(page.url()).pathname);
    if (/login\.html/.test(page.url())) {
      await w.fill(page.locator('#login-identifier'), me.phone);
      await w.fill(page.locator('#login-password'), me.password);
      await w.click(page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }), 'login');
      await page.waitForURL((u) => !/login\.html/.test(u.pathname));
      await page.waitForLoadState('networkidle');
      w.screen(new URL(page.url()).pathname);
    }
    await w.shot('after-login', { full: false });
    if (!/account\.html/.test(page.url())) {
      w.note(`after login landed on ${new URL(page.url()).pathname}, not the account`);
      await page.goto('/account.html');
    }
    // bookings tab (phone: a select box, desktop: tabs)
    const tab = page.locator('#tab-bookings');
    if (await tab.isVisible()) await w.click(tab, 'tab การจอง');
    else await w.select(page.locator('#account-mobile-nav'), 'bookings');
    await expect(page.locator('#panel-bookings')).toBeVisible();
    w.screen('account.html#bookings');
    await w.shot('bookings-tab', { full: true });
    const item = page.locator(`.account-request-item[data-appointment-id="${apptId}"]`);
    await item.scrollIntoViewIfNeeded();
    await w.click(item.getByRole('button', { name: 'เลื่อนนัด' }), 'เลื่อนนัด');
    await w.shot('reschedule-open', { full: false });
    await w.fill(page.locator(`#reschedule-date-${apptId}`), slot2.date);
    await page.locator(`#reschedule-date-${apptId}`).dispatchEvent('change');
    await expect(page.locator(`#reschedule-time-${apptId} option[value="${slot2.time}"]`)).toBeEnabled();
    await w.select(page.locator(`#reschedule-time-${apptId}`), slot2.time);
    await expect(item.locator('.seat-auto')).toBeEnabled();
    await item.locator('.seat-auto').scrollIntoViewIfNeeded();
    await w.shot('reschedule-filled');
    const confirm = item.getByRole('button', { name: 'ยืนยันเลื่อนนัด' });
    await confirm.scrollIntoViewIfNeeded();
    await w.click(confirm, 'ยืนยันเลื่อนนัด');
    await expect(item.locator('.account-reschedule')).toHaveCount(0);
    await item.scrollIntoViewIfNeeded();
    await w.shot('rescheduled');
    const r = await db.query(`SELECT to_char(appointment_time,'YYYY-MM-DD HH24:MI') at, status FROM appointments WHERE appointment_id=$1`, [apptId]);
    w.note(`after reschedule: ${r.rows[0].at} ${r.rows[0].status}`);
    // cancel it so the slot is free again; see what a cancelled booking looks like
    await w.click(item.getByRole('button', { name: 'ยกเลิก', exact: true }), 'ยกเลิก (clean-up)');
    const ask = page.getByRole('dialog').filter({ hasText: 'ต้องการยกเลิกนัดนี้หรือไม่' });
    await w.shot('cancel-ask');
    await w.click(ask.getByRole('button', { name: 'ยืนยันการยกเลิก' }), 'ยืนยันการยกเลิก');
    await expect(ask).toBeHidden();
    await page.waitForTimeout(1000);
    await w.shot('after-cancel', { full: true });
    w.note(`after cancel: ${(await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [apptId])).rows[0].status}`);
    w.done();
  });
});
