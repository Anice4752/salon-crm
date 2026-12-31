// ช่างใช้โทรศัพท์: ทุกหน้าต้องไม่ล้น และปุ่มต้องไม่บังข้อมูล
import { test, expect } from '../fixtures.mjs';
import { customerCtx, freeSlot, newCustomer } from '../api/helpers.mjs';

test.use({ role: 'staff' });
const PAGES = ['/tables', '/customers', '/appointments', '/receive', '/stock', '/orders', '/my-work', '/alerts'];
for (const [w, font] of [[320, 16], [360, 16], [390, 22]]) {
  test(`P01 จอกว้าง ${w}px ตัวอักษร ${font}px: ทุกหน้าไม่ล้นออกข้าง`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 700 });
    for (const u of PAGES) { await page.goto(u); await page.addStyleTag({ content: `html{font-size:${font}px !important}` }); await page.waitForTimeout(500);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); expect.soft(over, `${u} ล้น ${over}px`).toBeLessThanOrEqual(1); }
  });
}
test('P02 หน้าคิวนัดบนมือถือ: ปุ่มไม่บังชื่อบริการ/ช่าง/โต๊ะ/สถานะ', async ({ page, api, db, playwright, _guardStore }) => {
  const c = await newCustomer(api, { label: 'บังจอ' }); const slot = await freeSlot(db, { minutes: 60, skip: 4 }); const x = await customerCtx(playwright, _guardStore, c.session); const me = x.ctx ?? x;
  expect((await me.post('/api/me/appointments', { data: { service_ids: [4], appointment_time: `${slot.date}T${slot.time}:00`, table_mode: 'auto' } })).status()).toBe(201);
  await page.goto(`/appointments?date=${slot.date}`); const row = page.getByRole('row').filter({ hasText: c.name }); await expect(row).toBeVisible(); await row.scrollIntoViewIfNeeded();
  const hid = await row.evaluate((tr) => { const b = tr.lastElementChild.getBoundingClientRect(); return [...tr.children].slice(0, -1).map((td, i) => { const r = td.getBoundingClientRect(); return { i, seen: Math.round(Math.max(0, Math.min(r.right, r.top < b.bottom && b.top < r.bottom ? b.left : Infinity, innerWidth) - Math.max(r.left, 0))), w: Math.round(r.width) }; }).filter((c) => c.seen < c.w * 0.6); });
  console.log('P02', JSON.stringify(hid)); expect(hid.map((h) => ['เวลา', 'ลูกค้า', 'บริการ', 'ช่าง', 'โต๊ะ', 'สถานะ'][h.i])).toEqual([]);
});
test('P03 ปุ่มที่ช่างใช้บ่อยสูงอย่างน้อย 32px (นิ้วกดไม่พลาด)', async ({ page }) => {
  for (const u of PAGES) { await page.goto(u); await page.waitForTimeout(500); const small = await page.evaluate(() => [...document.querySelectorAll('main button, main a')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 32 && !e.closest('p'); }).map((e) => `${(e.innerText || e.ariaLabel || '').trim().slice(0, 20)} ${Math.round(e.getBoundingClientRect().height)}px`)); expect.soft([...new Set(small)].slice(0, 6), u).toEqual([]); }
});
