// Front desk (staff web, role "nan"): finding customers, the customer profile, editing, selling a package,
// "ยอดงานของฉัน" and the alerts page.
import { test, expect } from '../../fixtures.mjs';
import { bangkokToday } from '../../lib/dates.mjs';
import {
  NAME_PREFIX, PNG_1X1, baht, customerCtx, ensureProduct, ensureStock, newCustomer, pickFreeTable, r2, setStock, stockOf,
} from './helpers.mjs';

const HAIRCUT_PACKAGE = 'แพ็กเกจตัดผม 6 เดือน';
const TREAT_PACKAGE = 'แพ็กเกจทรีทเม้นท์ 5 ครั้ง';
const searchBox = (page) => page.getByRole('textbox', { name: 'ค้นหาลูกค้า' });
const thaiDate = (iso) => new Date(iso).toLocaleDateString('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' });

/** YYYY-MM-DD + n months with the same end-of-month clamping PostgreSQL uses (Dec 31 + 6 months = Jun 30) */
function addMonths(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number);
  const total = (m - 1) + n;
  const ny = y + Math.floor(total / 12), nm = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

test.describe('front desk: customers @staff', () => {
  test.use({ role: 'staff' }); // nan
  test('search by part of the phone or by a Thai name, then open the profile', async ({ page, db, api }) => {
    const tag = Date.now().toString().slice(-4);
    const c = await newCustomer(api, { label: `มณีรัตน์ ${tag}` });
    await page.goto('/customers');
    await expect(page.getByRole('heading', { name: 'ลูกค้า', level: 1 })).toBeVisible();

    await searchBox(page).fill('0');
    await expect(page.getByText('พิมพ์อย่างน้อย 2 ตัวอักษร')).toBeVisible();
    // the first digits of the number (as a customer would read them out), with or without dashes
    const head = `${c.phone.slice(0, 3)}-${c.phone.slice(3, 7)}`;
    await searchBox(page).fill(head);
    await expect(page.getByRole('button', { name: new RegExp(c.phone) })).toBeVisible();
    // Thai name: a middle part of the name
    await searchBox(page).fill(`มณีรัตน์ ${tag}`);
    const hit = page.getByRole('button', { name: new RegExp(c.phone) });
    await expect(hit).toBeVisible();
    await expect(page.getByRole('button', { name: new RegExp(c.phone) })).toHaveCount(1);
    // nothing found says so and offers to create
    await searchBox(page).fill(`ไม่มีใครชื่อ${tag}`);
    await expect(page.getByText(/ไม่พบลูกค้า/)).toBeVisible();
    await expect(page.getByRole('button', { name: '+ ลูกค้าใหม่' })).toBeVisible();
    // full number puts the exact match first
    await searchBox(page).fill(c.phone);
    await hit.click();
    await expect(page).toHaveURL(new RegExp(`/customers/${c.customerId}$`));
    await expect(page.getByRole('heading', { level: 1 })).toContainText(c.name);
    await expect(page.getByText(c.phone).first()).toBeVisible();
  });

  test('searching by the LAST digits of a phone number finds the customer @UX-04', async ({ page, api }) => {
    const c = await newCustomer(api, { label: 'ท้ายเบอร์' });
    await page.goto('/customers');
    await searchBox(page).fill(c.phone.slice(-4)); // "ลงท้าย 1234" is how most customers give their number
    await expect(page.getByRole('button', { name: new RegExp(c.phone) })).toBeVisible();
  });

  test('customer #1 (seed): allergy banner and package card on the profile match the database', async ({ page, db }) => {
    const { rows: [c] } = await db.query(`SELECT customer_id, customer_name, allergies FROM customers WHERE phone='0812345678'`);
    const { rows: [cv] } = await db.query(
      `SELECT remaining_treatments::float AS r, total_uses, to_char(expired_at,'YYYY-MM-DD"T"HH24:MI:SS') AS exp FROM customer_vouchers cv JOIN vouchers v USING (voucher_id)
        WHERE cv.customer_id=$1 AND v.voucher_name=$2`, [c.customer_id, TREAT_PACKAGE]);
    await page.goto('/customers');
    await searchBox(page).fill('0812345678');
    await page.getByRole('button', { name: /0812345678/ }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'ประวัติแพ้สารเคมี' })).toContainText(c.allergies);
    const card = page.locator('section', { hasText: 'แพ็กเกจ (Voucher)' });
    await expect(card).toContainText(TREAT_PACKAGE);
    await expect(card).toContainText(`ทรีทเม้นท์บำรุง · เหลือ ${cv.r}/${cv.total_uses} ครั้ง`);
    await expect(card).toContainText(`ใช้ไปแล้ว ${cv.total_uses - cv.r} จาก ${cv.total_uses} ครั้ง`);
    await expect(card).toContainText(`หมดอายุ ${thaiDate(cv.exp)}`);
  });

  test('the profile shows service history with Before/After photos, every health version and the package cards', async ({ page, db, api, playwright, _guardStore }) => {
    const staff = await api('staff');
    const c = await newCustomer(api, { label: 'โปรไฟล์', allergy: true });

    // --- three health declarations through the customer's own account (register + 2 edits)
    const me = await customerCtx(playwright, _guardStore, c.session);
    const base = { chemical_allergy: 'yes', chemical_details: 'แพ้น้ำยายืดผม', product_allergy: 'no', service_allergies: [], conditions: null };
    for (const h of [{ ...base, product_allergy: 'yes', product_details: 'น้ำหอม' }, { ...base, product_allergy: 'yes', product_details: 'น้ำหอม', conditions: 'ความดันสูง' }]) {
      const r = await me.put('/api/me/health', { data: { health: h, health_consent: true } });
      expect(r.status(), await r.text()).toBe(201);
    }
    await me.dispose();

    // --- a package, and one finished service with note + photos (done by nan, like a real day)
    const { rows: [v] } = await db.query('SELECT voucher_id, uses FROM vouchers WHERE voucher_name=$1', [TREAT_PACKAGE]);
    expect((await staff.post(`/api/customers/${c.customerId}/vouchers`, { data: { voucher_id: v.voucher_id, payment_method: 'TRANSFER' } })).status()).toBe(201);
    const { rows: tItems } = await db.query(`SELECT pi.product_id, pi.quantity_used::float AS q, pr.product_name, pr.unit FROM preset_items pi JOIN products pr USING (product_id) JOIN presets p USING (preset_id) WHERE p.preset_name='ทรีทเม้นท์บำรุง' ORDER BY pi.product_id`);
    for (const i of tItems) await ensureStock(staff, db, i.product_id, 60);
    const { rows: [tp] } = await db.query(`SELECT preset_id FROM presets WHERE preset_name='ทรีทเม้นท์บำรุง'`);
    const table = await pickFreeTable(db);
    const opened = await staff.post('/api/sessions', { data: { table_number: table, customer_id: c.customerId } });
    expect(opened.status(), await opened.text()).toBe(201);
    const sid = (await opened.json()).session_id;
    const applied = await staff.post(`/api/sessions/${sid}/presets`, { data: { preset_id: tp.preset_id } });
    expect(applied.status(), await applied.text()).toBe(201);
    const historyId = (await applied.json()).history.history_id;
    const up = await staff.put(`/api/customers/history/${historyId}`, { multipart: {
      hair_condition: 'ผมแห้ง ปลายแตก',
      before: { name: 'before.png', mimeType: 'image/png', buffer: PNG_1X1 },
      after: { name: 'after.png', mimeType: 'image/png', buffer: PNG_1X1 },
    } });
    expect(up.status(), await up.text()).toBe(200);
    expect((await staff.post(`/api/sessions/${sid}/checkout`, { data: { payment_method: 'CASH' } })).status()).toBe(200);

    // --- the profile
    await page.goto(`/customers/${c.customerId}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(c.name);
    // banner = the latest declaration
    const banner = page.getByRole('alert').filter({ hasText: 'ประวัติแพ้สารเคมี' });
    await expect(banner).toContainText('แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี): แพ้น้ำยายืดผม');
    await expect(banner).toContainText('โรคประจำตัว/ข้อควรระวัง: ความดันสูง');
    // health: latest + 2 earlier versions, each with its source and consent time
    const health = page.locator('section', { hasText: 'ข้อมูลสุขภาพที่ลูกค้าแจ้ง' });
    await expect(health).toContainText('แก้ไขเอง · ยินยอมเมื่อ');
    await expect(health).toContainText('ความดันสูง');
    const older = health.locator('details');
    await older.getByText('ฉบับก่อนหน้า (2)').click();
    await expect(older.locator('p').filter({ hasText: 'แก้ไขเอง' })).toHaveCount(1);
    await expect(older.locator('p').filter({ hasText: 'ตอนสมัคร' })).toHaveCount(1);
    // service history
    const hist = page.locator('section', { hasText: 'ประวัติทำผม' });
    await expect(hist).toContainText('ทรีทเม้นท์บำรุง');
    await expect(hist).toContainText('สภาพผม / โน้ต: ผมแห้ง ปลายแตก');
    // the API returns the chemicals without ORDER BY (json_agg), so check each one, not their order
    await expect(hist).toContainText('เคมีที่ใช้: ');
    for (const i of tItems) await expect(hist).toContainText(`${i.product_name} ${i.q.toLocaleString('th-TH')} ${i.unit}`);
    const { rows: [nanRow] } = await db.query("SELECT s.staff_name FROM staff s JOIN staff_credentials c USING (staff_id) WHERE c.username='nan'");
    await expect(hist).toContainText(nanRow.staff_name); // who did the service
    for (const [label, fig] of [['รูปก่อนทำ', 'Before'], ['รูปหลังทำ', 'After']]) {
      const img = hist.getByRole('img', { name: label });
      await expect(img).toBeVisible();
      await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
      await expect(hist.locator('figcaption', { hasText: fig })).toBeVisible();
    }
    await hist.getByRole('button', { name: 'ดูรูปก่อนทำขนาดใหญ่' }).click();
    const zoom = page.getByRole('dialog', { name: 'รูปก่อนทำ' });
    await expect(zoom.getByRole('img')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(zoom).toBeHidden();
    // package card (nothing used yet: the bill above did not use it)
    const pk = page.locator('section', { hasText: 'แพ็กเกจ (Voucher)' });
    await expect(pk).toContainText(TREAT_PACKAGE);
    await expect(pk).toContainText(`ทรีทเม้นท์บำรุง · เหลือ ${v.uses}/${v.uses} ครั้ง`);
    await expect(pk).toContainText(`ใช้ไปแล้ว 0 จาก ${v.uses} ครั้ง · มูลค่า ฿0`);
  });

  test('closing the edit box without saving asks first; reopening shows the saved values; saving works and validates', async ({ page, db, api, guard }) => {
    guard.allow(/status of 400/); // the bad-phone save below is answered 400 on purpose
    const c = await newCustomer(api, { label: 'แก้ข้อมูล' });
    await page.goto(`/customers/${c.customerId}`);
    await page.getByRole('button', { name: 'แก้ไขข้อมูล' }).click();
    const edit = page.getByRole('dialog', { name: 'แก้ไขข้อมูลลูกค้า' });
    const name = edit.getByRole('textbox', { name: 'ชื่อ-นามสกุล' });
    const notes = edit.getByRole('textbox', { name: 'บันทึกส่วนตัว' });
    await expect(name).toHaveValue(c.name);
    await expect(edit.getByRole('textbox', { name: 'เบอร์โทร' })).toHaveValue(c.phone);

    // nothing typed: closes at once
    await edit.getByRole('button', { name: 'ปิด' }).click();
    await expect(edit).toBeHidden();
    await page.getByRole('button', { name: 'แก้ไขข้อมูล' }).click();
    await expect(edit).toBeVisible();

    // typed something, then ✕ -> asks; "back to editing" keeps the text
    await name.fill('ชื่อที่ยังไม่บันทึก');
    await notes.fill('โน้ตที่ยังไม่บันทึก');
    await edit.getByRole('button', { name: 'ปิด' }).click();
    const ask = page.getByRole('dialog', { name: 'ปิดโดยไม่บันทึก?' });
    await expect(ask).toBeVisible();
    await ask.getByRole('button', { name: 'กลับไปกรอกต่อ' }).click();
    await expect(ask).toBeHidden();
    await expect(name).toHaveValue('ชื่อที่ยังไม่บันทึก');
    // Esc asks too; discard
    await page.keyboard.press('Escape');
    await expect(ask).toBeVisible();
    await ask.getByRole('button', { name: 'ปิดและทิ้งข้อมูล' }).click();
    await expect(edit).toBeHidden();
    expect((await db.query('SELECT customer_name, notes FROM customers WHERE customer_id=$1', [c.customerId])).rows[0]).toEqual({ customer_name: c.name, notes: null });
    await expect(page.getByRole('heading', { level: 1 })).toContainText(c.name);
    // reopening starts from the saved values, not from what was typed and thrown away
    await page.getByRole('button', { name: 'แก้ไขข้อมูล' }).click();
    await expect(name).toHaveValue(c.name);
    await expect(notes).toHaveValue('');

    // validation: a bad phone is refused with a message and nothing is saved
    await edit.getByRole('textbox', { name: 'เบอร์โทร' }).fill('12ab');
    await edit.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(edit.getByRole('alert')).toContainText('เบอร์โทร');
    expect((await db.query('SELECT phone FROM customers WHERE customer_id=$1', [c.customerId])).rows[0].phone).toBe(c.phone);
    // a real save: note + allergy text; "ไม่มี" in the allergy box is not an allergy
    await edit.getByRole('textbox', { name: 'เบอร์โทร' }).fill(c.phone);
    await notes.fill('ชอบน้ำอุ่น');
    await edit.getByRole('textbox', { name: 'ประวัติแพ้สารเคมี' }).fill('ไม่มี');
    await edit.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(edit).toBeHidden();
    await expect(page.getByText('บันทึกส่วนตัว: ชอบน้ำอุ่น')).toBeVisible();
    expect((await db.query('SELECT notes, allergies FROM customers WHERE customer_id=$1', [c.customerId])).rows[0]).toEqual({ notes: 'ชอบน้ำอุ่น', allergies: null });
    await expect(page.getByRole('alert').filter({ hasText: 'ประวัติแพ้สารเคมี' })).toHaveCount(0);
    await page.getByRole('button', { name: 'แก้ไขข้อมูล' }).click();
    await edit.getByRole('textbox', { name: 'ประวัติแพ้สารเคมี' }).fill('แพ้สีย้อมทดสอบ');
    await edit.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'ประวัติแพ้สารเคมี' })).toContainText('แพ้สีย้อมทดสอบ');
    const { rows: [aud] } = await db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action='UPDATE_CUSTOMER' AND target_id=$1`, [c.customerId]);
    expect(aud.n).toBe(2); // allergy edits are audited every time
  });

  test('selling a package: its own bill, a card that expires validity_months from today, usable at checkout', async ({ page, db, api }) => {
    const c = await newCustomer(api, { label: 'ขายแพ็กเกจ' });
    const { rows: [v] } = await db.query('SELECT voucher_id, price::float AS price, uses, validity_months, service_id FROM vouchers WHERE voucher_name=$1', [HAIRCUT_PACKAGE]);
    const { rows: [svc] } = await db.query('SELECT service_name, price::float AS price FROM services WHERE service_id=$1', [v.service_id]);
    await page.goto(`/customers/${c.customerId}`);
    await expect(page.locator('section', { hasText: 'แพ็กเกจ (Voucher)' })).toContainText('ไม่มี');
    await page.getByRole('button', { name: 'ขายแพ็กเกจ' }).click();
    const dialog = page.getByRole('dialog', { name: 'ขายแพ็กเกจ' });
    await expect(dialog.getByRole('button', { name: 'ยืนยันการขาย' })).toBeDisabled();
    await expect(dialog.getByText('เลือกแพ็กเกจ Voucher ก่อน')).toBeVisible();
    // only packages on sale are offered (the old A/B/C cards and stopped ones are not)
    const pick = dialog.locator('select').first();
    const options = await pick.locator('option').allTextContents();
    expect(options.some((t) => /^Voucher [\d,]+ /.test(t))).toBe(false);
    await pick.selectOption({ label: `${HAIRCUT_PACKAGE} (${baht(v.price)})` });
    await expect(dialog.getByRole('status')).toContainText(`${svc.service_name} × ${v.uses} ครั้ง · อายุ ${v.validity_months} เดือน`);
    await expect(dialog.getByRole('status')).toContainText(`ราคา ${baht(v.price)} (ราคาปกติ ${baht(svc.price * v.uses)})`);
    await dialog.locator('select').nth(1).selectOption({ label: 'โอนเงิน' });
    await dialog.getByRole('button', { name: 'ยืนยันการขาย' }).click();
    await expect(page.getByText('ขายแพ็กเกจแล้ว')).toBeVisible();
    // the receipt opens by itself; its back button returns to the customer
    await expect(page).toHaveURL(/\/receipt\/\d+$/);
    await page.getByRole('link', { name: '← กลับหน้าลูกค้า' }).click();
    await expect(page).toHaveURL(new RegExp(`/customers/${c.customerId}$`));

    const today = bangkokToday();
    const { rows: [card] } = await db.query(
      `SELECT customer_voucher_id, remaining_treatments::float AS r, total_uses, service_id, to_char(expired_at,'YYYY-MM-DD') AS exp, is_active FROM customer_vouchers WHERE customer_id=$1`, [c.customerId]);
    expect(card).toMatchObject({ r: v.uses, total_uses: v.uses, service_id: v.service_id, exp: addMonths(today, v.validity_months), is_active: true });
    const pk = page.locator('section', { hasText: 'แพ็กเกจ (Voucher)' });
    await expect(pk).toContainText(`${svc.service_name} · เหลือ ${v.uses}/${v.uses} ครั้ง`);
    await expect(pk).toContainText(`หมดอายุ ${thaiDate(`${card.exp}T00:00:00`)}`);
    // the sale is its own bill, paid and attributed to nan
    const { rows: bills } = await db.query(`SELECT order_id, total_amount::float AS total, net_amount::float AS net, status, payment_method, session_id, paid_confirmed_by, (SELECT staff_id FROM staff_credentials WHERE username='nan') AS nan FROM orders WHERE customer_id=$1`, [c.customerId]);
    expect(bills).toHaveLength(1);
    expect(bills[0]).toMatchObject({ total: v.price, net: v.price, status: 'COMPLETED', payment_method: 'TRANSFER', session_id: null });
    expect(bills[0].paid_confirmed_by).toBe(bills[0].nan);
    expect((await db.query('SELECT count(*)::int AS n FROM order_details WHERE order_id=$1', [bills[0].order_id])).rows[0].n).toBe(0);
  });

  test('the receipt of a package sale says which package was bought @UX-03', async ({ page, db, api }) => {
    const staff = await api('staff');
    const c = await newCustomer(api, { label: 'ใบเสร็จแพ็กเกจ' });
    const { rows: [v] } = await db.query('SELECT voucher_id FROM vouchers WHERE voucher_name=$1', [HAIRCUT_PACKAGE]);
    expect((await staff.post(`/api/customers/${c.customerId}/vouchers`, { data: { voucher_id: v.voucher_id, payment_method: 'CASH' } })).status()).toBe(201);
    const { rows: [o] } = await db.query('SELECT order_id FROM orders WHERE customer_id=$1', [c.customerId]);
    await page.goto(`/receipt/${o.order_id}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(`R${String(o.order_id).padStart(6, '0')}`);
    await expect(page.getByText('ซื้อแพ็กเกจ').first()).toBeVisible();
    await expect(page.locator('div.font-mono')).toContainText(HAIRCUT_PACKAGE);
  });

  test('the receipt header carries the shop name MY88 SALON @BUG-05', async ({ page, db }) => {
    const { rows: [o] } = await db.query("SELECT order_id FROM orders WHERE status='COMPLETED' ORDER BY order_id DESC LIMIT 1");
    await page.goto(`/receipt/${o.order_id}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('ใบเสร็จรับเงิน');
    await expect(page.locator('div.font-mono').locator('div.text-lg.font-bold')).toHaveText('MY88 SALON');
  });

  test('"ยอดงานของฉัน" counts a service nan just finished (revenue, commission, today\'s row)', async ({ page, db, api }) => {
    const staff = await api('staff');
    const { rows: [nan] } = await db.query(`SELECT staff_id FROM staff_credentials WHERE username='nan'`);
    const month = `to_char(NOW() AT TIME ZONE 'Asia/Bangkok','YYYY-MM-01')::date`;
    const mine = async () => {
      const { rows: [r] } = await db.query(
        `SELECT COALESCE(SUM(od.subtotal) FILTER (WHERE od.item_type='SERVICE'),0)::float AS rev, COUNT(*) FILTER (WHERE od.item_type='SERVICE')::int AS n
           FROM order_details od JOIN orders o USING (order_id) WHERE od.staff_id=$1 AND o.status='COMPLETED' AND o.order_date >= ${month}`, [nan.staff_id]);
      const { rows: [t] } = await db.query(
        `SELECT COALESCE(SUM(od.subtotal) FILTER (WHERE od.item_type='SERVICE'),0)::float AS rev, COUNT(*) FILTER (WHERE od.item_type='SERVICE')::int AS n
           FROM order_details od JOIN orders o USING (order_id) WHERE od.staff_id=$1 AND o.status='COMPLETED' AND o.order_date::date = (NOW() AT TIME ZONE 'Asia/Bangkok')::date`, [nan.staff_id]);
      return { rev: r.rev, n: r.n, todayRev: t.rev, todayN: t.n };
    };
    const before = await mine();
    const { rows: [h] } = await db.query('SELECT price::float AS price FROM services WHERE service_id=4');
    const table = await pickFreeTable(db);
    const c = await newCustomer(api, { label: 'ยอดงาน' });
    const s = await (await staff.post('/api/sessions', { data: { table_number: table, customer_id: c.customerId } })).json();
    expect((await staff.post(`/api/sessions/${s.session_id}/services`, { data: { service_id: 4 } })).status()).toBe(201);
    expect((await staff.post(`/api/sessions/${s.session_id}/checkout`, { data: { payment_method: 'CASH' } })).status()).toBe(200);
    const after = await mine();
    expect(after).toMatchObject({ rev: r2(before.rev + h.price), n: before.n + 1, todayRev: r2(before.todayRev + h.price), todayN: before.todayN + 1 });

    const api2 = await (await staff.get('/api/my-work')).json();
    await page.goto('/my-work');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('ยอดงานของฉัน');
    await expect(page.getByText(`ค่าคอมมิชชัน ${api2.commission_rate * 100}% ของค่าบริการ`)).toBeVisible();
    expect(api2.service_revenue).toBe(after.rev);
    await expect(page.locator('.card').filter({ hasText: 'ยอดค่าบริการ' })).toContainText(baht(after.rev));
    await expect(page.locator('.card').filter({ hasText: 'ค่าคอมมิชชันโดยประมาณ' })).toContainText(baht(r2(after.rev * api2.commission_rate)));
    const row = page.getByRole('row').filter({ hasText: thaiDate(`${bangkokToday()}T00:00:00`) }).first();
    const cells = await row.getByRole('cell').allTextContents();
    expect(cells[1].trim()).toBe(String(after.todayN));
    expect(cells[2].trim()).toBe(baht(after.todayRev));
  });

  test('the alerts page lists low-stock warnings; "อ่านทั้งหมดแล้ว" clears them and the bell count @BUG-04', async ({ page, db, api }) => {
    const manager = await api('manager');
    const staff = await api('staff');
    const admin = await api('admin');
    const name = `${NAME_PREFIX} สินค้าแจ้งเตือน`;
    const pid = await ensureProduct(admin, db, { name, price: 0, min: 4 });
    await setStock(manager, db, pid, 10);
    for (const q of [7, 3]) { // 10 -> 3 crosses the threshold (WARNING), 3 -> 0 runs out (CRITICAL: admin only)
      const r = await manager.post(`/api/products/${pid}/adjust`, { data: { type: 'DAMAGE', quantity: q, reason: 'e2e ทำให้เกิดแจ้งเตือน' } });
      expect(r.status(), await r.text()).toBe(200);
    }
    const adminAlerts = await (await admin.get('/api/alerts')).json();
    expect(adminAlerts.filter((a) => a.product_id === pid && !a.is_read).map((a) => a.level).sort()).toContain('CRITICAL');

    const unreadFor = async () => {
      const w = await (await staff.get('/api/alerts')).json();
      const b = await (await staff.get('/api/customers/birthdays')).json();
      const n = await (await staff.get('/api/notifications')).json(); // bookings made by customers online count too (A1)
      return w.length + n.length + b.filter((x) => x.birthday_today).length;
    };
    const label = (n) => (n ? `แจ้งเตือน ${n} รายการ` : 'แจ้งเตือน');
    const n0 = await unreadFor();
    expect(n0).toBeGreaterThanOrEqual(1);

    await page.goto('/tables');
    const bell = page.getByRole('button', { name: /^แจ้งเตือน/ });
    await expect(bell).toHaveAttribute('aria-label', label(n0));
    await bell.click();
    await expect(page).toHaveURL(/\/alerts$/);
    await expect(page.getByRole('heading', { name: 'แจ้งเตือน', level: 1 })).toBeVisible();
    const warn = page.locator('.card').filter({ hasText: `⚠️ สต๊อกใกล้หมด: ${name}` });
    await expect(warn.first()).toContainText('ตอนแจ้ง 3 ชิ้น (เกณฑ์ 4 ชิ้น)');
    await expect(page.locator('.card').filter({ hasText: `⛔ สต๊อกหมด: ${name}` })).toHaveCount(0); // critical = admin only

    await page.getByRole('button', { name: 'อ่านทั้งหมดแล้ว' }).click();
    await expect(warn.first().getByText('อ่านแล้ว')).toBeVisible();
    expect(await (await staff.get('/api/alerts')).json()).toEqual([]);
    const n1 = await unreadFor();
    // the bell must follow at once: a staff member who just pressed "all read" should not still see the old number
    await expect(bell).toHaveAttribute('aria-label', label(n1), { timeout: 4000 });
    expect(adminAlerts.length).toBeGreaterThan(0);
  });
});
