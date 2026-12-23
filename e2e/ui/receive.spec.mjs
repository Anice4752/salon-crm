// Receiving goods by scanning (staff web). Stock is checked in the database. The camera is a canvas that shows a
// real EAN-13 / QR picture, so video -> bar code reader -> counting is the code that runs on a phone.
import { createRequire } from 'node:module';
import { test, expect } from '../fixtures.mjs';
import { STAFF } from '../lib/accounts.mjs';

const QRCode = createRequire(new URL('../../web/package.json', import.meta.url))('qrcode');
let seq = Date.now() % 1e9;
const ean13 = () => { const d = `885${String(++seq).padStart(9, '0')}`; const s = [...d].reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0); return d + ((10 - (s % 10)) % 10); };
async function product(db, { name, unit = 'ml', packUnit = 'ขวด', pack = 1000, barcode = null }) {
  const full = `${name} ${++seq}`;
  const { rows: [p] } = await db.query(
    `INSERT INTO products (product_name, barcode, unit, pack_unit, pack_size, price, cost_price, current_stock, min_stock_level) VALUES ($1,$2,$3,$4,$5,100,77.77,5000,10) RETURNING product_id`,
    [full, barcode, unit, packUnit, pack]);
  return { id: p.product_id, name: full, barcode };
}
const stock = async (db, p) => Number((await db.query('SELECT current_stock FROM products WHERE product_id=$1', [p.id])).rows[0].current_stock);
async function order(api, lines) {
  const r = await (await api('manager')).post('/api/purchase-orders', { data: { items: lines.map(([p, n, unit_type = 'PACK']) => ({ product_id: p.id, quantity_ordered: n, unit_type, unit_cost: 50 })) } });
  expect(r.status(), await r.text()).toBe(201);
  return r.json();
}
const openOrder = async (page, po) => { await page.goto('/receive'); await page.getByRole('button', { name: new RegExp(po.po_number) }).click(); };
const type = async (page, text) => { await page.getByLabel(/พิมพ์ชื่อ หรือเลข/).fill(text); await page.keyboard.press('Enter'); };
const amount = (page, p) => page.getByLabel(`จำนวน ${p.name}`);
const next = (page) => page.getByRole('button', { name: 'ตรวจก่อนรับเข้า' }).click();
const confirm = (page) => page.getByRole('button', { name: 'ยืนยันรับเข้าสต๊อก' });
const done = (page) => page.getByRole('heading', { name: 'รับของเข้าสต๊อกแล้ว' });

test.describe('receiving goods @staff', () => {
  test.use({ role: 'staff' });

  test('against an order: one short, one over; stock rises, the rest keeps waiting, the manager sees it and closes it', async ({ page, api, db, browser }) => {
    const [a, b] = [await product(db, { name: 'รับของ ครีม', barcode: ean13() }), await product(db, { name: 'รับของ สี', unit: 'หลอด', packUnit: 'กล่อง', pack: 12, barcode: ean13() })];
    const po = await order(api, [[a, 3], [b, 2, 'BASE']]);
    await openOrder(page, po);
    await type(page, a.barcode); await type(page, a.barcode);
    await expect(amount(page, a)).toHaveValue('2');
    await expect(page.getByRole('status').filter({ hasText: a.name })).toContainText('นับแล้ว 2 ขวด');
    await type(page, b.barcode);
    await amount(page, b).fill('3');
    await next(page);
    await expect(page.getByRole('region', { name: 'ยังขาด' }).getByRole('listitem').filter({ hasText: a.name })).toContainText('2 ขวด จาก 3 ขวด');
    await expect(page.getByRole('region', { name: 'เกินที่สั่ง' })).toContainText(b.name);
    await expect(confirm(page)).toBeDisabled(); // ของเกินต้องติ๊กรับทราบ
    expect(await stock(db, a)).toBe(5000);
    await page.getByRole('checkbox', { name: /ตรวจแล้ว/ }).check();
    await confirm(page).dblclick();
    await expect(done(page)).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: a.name })).toContainText('7,000');
    expect([await stock(db, a), await stock(db, b)]).toEqual([7000, 5003]);
    await page.getByRole('button', { name: 'รับของชุดต่อไป' }).click();
    await expect(page.getByRole('button', { name: new RegExp(po.po_number) })).toContainText('รับมาบางส่วน');

    const ctx = await browser.newContext({ storageState: (await import('../global-setup.mjs')).authFile('manager'), baseURL: new URL(page.url()).origin });
    const m = await ctx.newPage();
    await m.goto('/purchase-orders');
    const card = m.locator('div.card').filter({ has: m.locator('b', { hasText: po.po_number }) });
    await expect(card).toContainText('รับบางส่วน'); await expect(card).toContainText('รับแล้ว 2/3');
    await expect(card.getByRole('button', { name: 'ยกเลิก' })).toHaveCount(0);
    await expect(card.getByRole('link', { name: 'สแกนรับของที่เหลือ' })).toBeVisible();
    await card.getByRole('button', { name: 'ปิดใบ ของที่เหลือไม่มาแล้ว' }).click();
    await m.getByRole('dialog').getByRole('button', { name: 'ปิดใบ' }).click();
    await expect(card).toContainText('รับของแล้ว');
    expect(await stock(db, a)).toBe(7000);
    await ctx.close();
  });

  test('opened from the purchase order page: goes straight to that order; a count in progress for another order is kept', async ({ page, db, api }) => {
    const [a, b] = [await product(db, { name: 'รับของ ใบแรก', barcode: ean13() }), await product(db, { name: 'รับของ ใบสอง' })];
    const [first, second] = [await order(api, [[a, 1]]), await order(api, [[b, 1]])];
    await page.goto(`/receive?po=${first.po_id}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(first.po_number);
    await type(page, a.barcode); await expect(amount(page, a)).toHaveValue('1');
    await page.goto(`/receive?po=${second.po_id}`); // ยังนับใบแรกค้างอยู่
    await expect(page.getByRole('alert')).toContainText('นับค้าง');
    await expect(amount(page, a)).toHaveValue('1');
    await page.getByRole('button', { name: 'ทิ้งรายการที่นับ' }).click(); await page.getByRole('button', { name: 'ทิ้งรายการ', exact: true }).click();
    await page.getByRole('button', { name: new RegExp(second.po_number) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(second.po_number);
    await page.goto('/receive?po=999999999'); // ใบสองยังไม่ได้นับอะไร จึงไม่มีอะไรค้าง
    await expect(page.getByRole('alert')).toContainText('ไม่ได้รอรับของ');
    await expect(page.getByRole('button', { name: 'รับของไม่มีใบสั่ง' })).toBeVisible();
  });

  test('without an order, found by name; the list survives a refresh', async ({ page, db }) => {
    const a = await product(db, { name: 'รับของ ไม่มีบาร์โค้ด' });
    await page.goto('/receive');
    await page.getByRole('button', { name: 'รับของไม่มีใบสั่ง' }).click();
    await page.getByLabel(/พิมพ์ชื่อ หรือเลข/).fill(a.name.slice(0, 12));
    await page.getByRole('option', { name: a.name }).click();
    await page.getByRole('button', { name: `เพิ่ม ${a.name}` }).click();
    await expect(amount(page, a)).toHaveValue('2');
    await page.reload();
    await expect(amount(page, a)).toHaveValue('2');
    await page.getByLabel(`หน่วย ${a.name}`).selectOption('BASE');
    await amount(page, a).fill('250');
    await next(page); await confirm(page).click();
    await expect(done(page)).toBeVisible();
    expect(await stock(db, a)).toBe(5250);
    await page.reload(); // รับเสร็จแล้ว ไม่มีรายการค้าง
    await expect(page.getByRole('button', { name: 'รับของไม่มีใบสั่ง' })).toBeVisible();
  });

  test('an unknown bar code is tied to a product once and known from then on; a web link QR is refused', async ({ page, db, api }) => {
    const code = ean13();
    const [a, taken] = [await product(db, { name: 'รับของ ผูกเลข' }), await product(db, { name: 'รับของ มีเลขแล้ว', barcode: ean13() })];
    const po = await order(api, [[a, 2]]);
    await openOrder(page, po);
    await type(page, 'https://brand.example/p/1');
    await expect(page.getByRole('alert').filter({ hasText: 'บาร์โค้ดแบบแท่ง' })).toBeVisible();
    await type(page, code);
    const d = page.getByRole('dialog', { name: 'ยังไม่รู้จักเลขนี้' });
    await expect(d).toContainText(code);
    await d.getByLabel('ค้นหาสินค้า').fill(taken.name);
    await expect(d.getByRole('button', { name: new RegExp(taken.name) })).toBeDisabled(); // พนักงานเปลี่ยนบาร์โค้ดเดิมไม่ได้
    await d.getByLabel('ค้นหาสินค้า').fill(a.name);
    await d.getByRole('button', { name: new RegExp(a.name) }).click();
    await expect(d).toBeHidden();
    await expect(amount(page, a)).toHaveValue('1');
    await type(page, code);
    await expect(amount(page, a)).toHaveValue('2');
    expect((await db.query('SELECT barcode FROM products WHERE product_id=$1', [a.id])).rows[0].barcode).toBe(code);
  });

  test('the answer is lost after the server has saved: pressing again does not add stock twice', async ({ page, db, api, guard }) => {
    guard.allow(/ERR_FAILED|ERR_CONNECTION/);
    const a = await product(db, { name: 'รับของ เน็ตหลุด', barcode: ean13() });
    const po = await order(api, [[a, 1]]);
    await openOrder(page, po);
    await type(page, a.barcode); await next(page);
    await page.route('**/api/receiving', async (r) => { await r.fetch(); await r.abort(); }, { times: 1 });
    await confirm(page).click();
    await expect(page.getByRole('alert').filter({ hasText: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้' })).toBeVisible();
    expect(await stock(db, a)).toBe(6000);
    await confirm(page).click();
    await expect(done(page)).toBeVisible();
    expect(await stock(db, a)).toBe(6000);
  });

  test('the answer is lost and the list is changed before pressing again: told what is already in, nothing is hidden', async ({ page, db, guard }) => {
    guard.allow(/ERR_FAILED|ERR_CONNECTION|status of 409/);
    const a = await product(db, { name: 'รับของ แก้หลังเน็ตหลุด', barcode: ean13() });
    await page.goto('/receive'); await page.getByRole('button', { name: 'รับของไม่มีใบสั่ง' }).click();
    await type(page, a.barcode); await next(page);
    await page.route('**/api/receiving', async (r) => { await r.fetch(); await r.abort(); }, { times: 1 });
    await confirm(page).click();
    await expect(page.getByRole('alert').filter({ hasText: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้' })).toBeVisible();
    await page.getByRole('button', { name: 'กลับไปนับต่อ' }).click();
    await type(page, a.barcode); await next(page); await confirm(page).click();
    await expect(page.getByRole('alert').filter({ hasText: 'รับเข้าไปแล้ว' })).toBeVisible();
    expect(await stock(db, a)).toBe(6000);
    await page.getByRole('button', { name: 'ดูของที่รับเข้าไปแล้ว' }).click();
    await expect(done(page)).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: a.name })).toContainText('6,000');
  });

  test('login expires while counting: log in again on the same page and carry on', async ({ page, db, guard }) => {
    guard.allow(/status of 401/);
    const a = await product(db, { name: 'รับของ หมดเวลา', barcode: ean13() });
    await page.goto('/receive'); await page.getByRole('button', { name: 'รับของไม่มีใบสั่ง' }).click();
    await type(page, a.barcode); await next(page);
    await page.evaluate(() => { const k = 'salon-crm-auth'; const v = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify({ ...v, accessToken: 'x.y.z', refreshToken: 'revoked-refresh-token-value' })); });
    await confirm(page).click();
    const d = page.getByRole('dialog', { name: 'หมดเวลาเข้าสู่ระบบ' });
    await d.getByLabel('ชื่อผู้ใช้').fill(STAFF.staff.username); await d.getByLabel('รหัสผ่าน').fill(STAFF.staff.password);
    await d.getByRole('button', { name: 'เข้าสู่ระบบและทำต่อ' }).click();
    await expect(d).toBeHidden();
    await confirm(page).click();
    await expect(done(page)).toBeVisible();
    expect(await stock(db, a)).toBe(6000);
  });

  test('camera refused or missing: says so in Thai, and typing still works', async ({ page, db }) => {
    const a = await product(db, { name: 'รับของ ไม่มีกล้อง', barcode: ean13() });
    await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
    await page.goto('/receive'); await page.getByRole('button', { name: 'รับของไม่มีใบสั่ง' }).click();
    await page.getByRole('button', { name: 'เปิดกล้องสแกน' }).click();
    await expect(page.getByRole('alert')).toContainText('อนุญาตให้ใช้กล้อง');
    await type(page, a.barcode);
    await expect(amount(page, a)).toHaveValue('1');
  });

  test('the camera reads a bar code and a shop QR; holding still counts once, showing it again counts again', async ({ page, db }) => {
    const [a, b] = [await product(db, { name: 'รับของ กล้อง', barcode: ean13() }), await product(db, { name: 'รับของ QR ร้าน' })];
    const fresh = await product(db, { name: 'รับของ ผูกหน้ากล้อง' });
    const qr = await QRCode.toDataURL(`MY88-${String(b.id).padStart(4, '0')}`, { width: 300, margin: 4 });
    await page.addInitScript(() => {
      const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d');
      const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
      const P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
      const inv = (s) => [...s].map((x) => (x === '1' ? '0' : '1')).join(''); const rev = (s) => [...s].reverse().join('');
      let show = null; let img = null;
      const draw = () => {
        g.fillStyle = '#ddd'; g.fillRect(0, 0, 1280, 720);
        if (img) g.drawImage(img, 490, 210);
        if (show) {
          const bits = `101${[...show.slice(1, 7)].map((d, i) => (P[show[0]][i] === 'L' ? L[d] : rev(inv(L[d])))).join('')}01010${[...show.slice(7)].map((d) => inv(L[d])).join('')}101`;
          g.fillStyle = '#fff'; g.fillRect(350, 200, 580, 320); g.fillStyle = '#000';
          [...bits].forEach((x, i) => { if (x === '1') g.fillRect(450 + i * 4, 240, 4, 240); });
        }
      };
      setInterval(draw, 60);
      window.__show = (code) => { show = code; img = null; };
      window.__qr = (src) => { show = null; const i = new Image(); i.onload = () => { img = i; }; i.src = src; };
      navigator.mediaDevices.getUserMedia = async () => c.captureStream(15);
    });
    const remote = []; page.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:|https:\/\/fonts\.(googleapis|gstatic)\.com)/.test(r.url())) remote.push(r.url()); });
    await page.goto('/receive'); await page.getByRole('button', { name: 'รับของไม่มีใบสั่ง' }).click();
    await page.getByRole('button', { name: 'เปิดกล้องสแกน' }).click();
    await page.evaluate((c) => window.__show(c), a.barcode);
    await expect(amount(page, a)).toHaveValue('1');
    await page.waitForTimeout(2500); // ถือค้างไว้
    await expect(amount(page, a)).toHaveValue('1');
    await page.evaluate(() => window.__show(null)); await page.waitForTimeout(1600);
    await page.evaluate((c) => window.__show(c), a.barcode);
    await expect(amount(page, a)).toHaveValue('2');
    await page.evaluate((s) => window.__qr(s), qr);
    await expect(amount(page, b)).toHaveValue('1');
    // เลขใหม่: ผูกทั้งที่ยังถือขวดค้างอยู่หน้ากล้อง ต้องนับแค่ 1 และกด "ข้าม" แล้วกล่องต้องไม่เด้งกลับมาเอง
    const d = page.getByRole('dialog', { name: 'ยังไม่รู้จักเลขนี้' });
    await page.evaluate((x) => window.__show(x), ean13());
    await d.getByRole('button', { name: 'ข้ามเลขนี้' }).click();
    await page.waitForTimeout(2000); await expect(d).toBeHidden();
    await page.evaluate((x) => window.__show(x), ean13());
    await d.getByLabel('ค้นหาสินค้า').fill(fresh.name); await page.waitForTimeout(1300);
    await d.getByRole('button', { name: new RegExp(fresh.name) }).click();
    await page.waitForTimeout(2000);
    await expect(amount(page, fresh)).toHaveValue('1');
    await page.getByRole('button', { name: 'ปิดกล้อง' }).click();
    await expect(page.locator('video')).toHaveCount(0);
    expect(remote, 'the reader is served by our own site').toEqual([]);
  });

  test('printing shop QR codes: products without a bar code are ticked, each QR carries the shop code', async ({ page, db }) => {
    const a = await product(db, { name: 'รับของ พิมพ์คิวอาร์' });
    await page.goto('/receive'); await page.getByRole('link', { name: 'พิมพ์ QR สินค้า' }).click();
    await expect(page.getByRole('checkbox', { name: a.name })).toBeChecked();
    await expect(page.getByRole('img', { name: `QR ${a.name}` })).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('img', { name: `QR ${a.name}` })).toBeVisible();
    await expect(page.getByRole('button', { name: 'พิมพ์', exact: true })).toBeHidden();
    await expect(page.getByRole('checkbox', { name: a.name })).toBeHidden();
    await expect(page.getByRole('button', { name: 'ออกจากระบบ' })).toBeHidden();
    await expect(page.getByRole('navigation')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await page.getByRole('checkbox', { name: a.name }).uncheck();
    await expect(page.getByRole('img', { name: `QR ${a.name}` })).toHaveCount(0);
  });
});
