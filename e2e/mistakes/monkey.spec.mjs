// ลิงกดมั่ว: กดปุ่ม/กรอกค่าแปลกแบบสุ่ม (เลขสุ่มคงที่ ทำซ้ำได้) แล้วดูว่าหน้าขาว มี error แดง หรือเซิร์ฟเวอร์ล่มไหม
import { test, expect } from '../fixtures.mjs';
import { CUSTOMER_URL } from '../playwright.config.mjs';
import { apiRegister, signIn } from '../lib/customer.mjs';

const JUNK = ['', ' ', '0', '-5', '99999999999', '1.005', 'กขค', '๑๒๓', '😀', "'; --", '<b>x</b>', 'ก'.repeat(300)];
async function monkey(page, start, steps, seed, home) {
  let s = seed; const R = (n) => { s = (s * 48271) % 2147483647; return Math.floor(s / 7) % n; }; const log = []; const bad = []; const w = { ok: 0, no: 0, why: {} }; page.on('response', (x) => { if (x.request().method() !== 'GET' && /\/api\//.test(x.url()) && !/quote|refresh/.test(x.url())) w[x.ok() ? 'ok' : 'no']++; if (!x.ok()) { const m = `${x.request().method()} ${new URL(x.url()).pathname.replace(/\d+/g, 'N')} ${x.status()}`; w.why[m] = (w.why[m] || 0) + 1; } });
  page.on('dialog', (d) => d.accept().catch(() => {}));
  await page.goto(start); await page.waitForTimeout(500);
  for (let i = 0; i < steps; i++) {
    if (!page.url().startsWith(home) || /login/.test(page.url()) || (i % 25 === 24 && !(await page.locator('[role=dialog], dialog[open]').count()))) await page.goto(start);
    const n = await page.evaluate(() => { document.querySelectorAll('[data-mk]').forEach((e) => e.removeAttribute('data-mk')); const top = [...document.querySelectorAll('dialog[open], [role=dialog]')].filter((e) => e.offsetParent !== null || e.open).at(-1) || document.querySelector('main') || document; let k = 0; for (const e of top.querySelectorAll('button:not([disabled]), a[href], input:not([type=file]), select, textarea')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue; const t = `${e.innerText || ''} ${e.getAttribute('aria-label') || ''} ${e.getAttribute('href') || ''}`; if (/ออกจากระบบ|logout|line\.|lin\.ee|LINE|tel:|mailto:|maps|facebook|instagram|พิมพ์|กล้อง|เปลี่ยนรหัส/i.test(t) || e.target === '_blank' || /LINE userId/.test(e.closest('label')?.innerText || '')) continue; e.setAttribute('data-mk', k++); } return k; });
    if (!n) { await page.goto(start); continue; }
    const el = page.locator(`[data-mk="${R(n)}"]`).first(); const tag = await el.evaluate((e) => `${e.tagName}:${e.type || ''}:${(e.innerText || e.getAttribute('aria-label') || e.name || '').trim().slice(0, 30)}`).catch(() => '?'); log.push(`${new URL(page.url()).pathname} ${tag}`);
    try { if (/^(INPUT|TEXTAREA)/.test(tag) && !/checkbox|radio/.test(tag)) { const v = /date:|:date/.test(tag) ? ['2569-01-06', '2026-02-28', ''][R(3)] : /time/.test(tag) ? ['23:59', '00:00', ''][R(3)] : /number/.test(tag) ? ['', '0', '-5', '99999999999', '1.005', '1', '2', '100', '30'][R(9)] : (R(2) ? ['ทดสอบ ลิง', `099${1000000 + R(8999999)}`, 'ทดสอบ'][R(3)] : JUNK[R(JUNK.length)]); await el.fill(v, { timeout: 700 }); } else if (/^SELECT/.test(tag)) await el.selectOption({ index: R(4) }, { timeout: 700 }); else if (R(5) === 0) await el.dblclick({ timeout: 700 }); else await el.click({ timeout: 700 }); } catch { /* ถูกบัง/หายไปแล้ว */ }
    await page.waitForTimeout(60);
    if (i % 5 === 4) { await page.waitForTimeout(250); const txt = await page.evaluate(() => document.body.innerText.trim()).catch(() => 'nav'); const weird = txt.match(/[^\n]{0,30}\b(NaN|undefined|Invalid Date|\[object Object\])\b[^\n]{0,30}/); if (txt.length < 15 || weird) bad.push(`${page.url()} ${weird?.[0] ?? 'หน้าว่าง'} | ${log.slice(-6).join(' > ')}`); }
  }
  console.log(start, 'เขียนข้อมูล', w.ok, 'ครั้ง ถูกปฏิเสธ', w.no, JSON.stringify(w.why));
  return { bad: [...new Set(bad)], log };
}
const report = (guard, r, info) => { const fatal = guard.entries.filter((e) => e.kind === 'pageerror' || /^http-5/.test(e.kind) || (e.kind === 'console.error' && !/status of 4\d\d|Failed to load|ERR_/.test(e.text))); guard.allow(/.*/); if (fatal.length || r.bad.length) console.log(info, JSON.stringify([...new Set(fatal.map((e) => `${e.kind} ${e.text.slice(0, 240)} @ ${e.where}`))].slice(0, 6)), r.bad.slice(0, 5), 'ท้าย:', r.log.slice(-8)); expect.soft(fatal.map((e) => e.text.slice(0, 160))).toEqual([]); expect(r.bad).toEqual([]); };
// หน้าพนักงานต้องอยู่ท้ายสุด: ลิงแก้บัญชีเจ้าของจนเข้าระบบไม่ได้ (บัค A10) แล้วเคสหลังจากนั้นจะติดหน้าล็อกอิน
for (const [role, starts] of Object.entries({ admin: ['/tables', '/appointments', '/admin/products', '/admin/services', '/admin/tables', '/admin/vouchers', '/admin/presets', '/promotions', '/purchase-orders', '/reports', '/stock', '/receive', '/customers'], staff: ['/tables', '/appointments', '/customers', '/receive', '/my-work'], 'admin (ท้ายสุด)': ['/admin/staff'] })) {
  test.describe(role, () => { test.use({ role: role.split(' ')[0] }); starts.forEach((u, i) => test(`M ${role} กดมั่ว 90 ครั้งจาก ${u}`, async ({ page, guard, baseURL }) => { test.setTimeout(120_000); report(guard, await monkey(page, u, 90, 1000 + i * 37, baseURL), `${role} ${u}`); })); });
}
for (const [i, u] of ['index', 'booking', 'account', 'services', 'register', 'gift-voucher'].entries()) test(`M ลูกค้ากดมั่ว 90 ครั้งจาก ${u}`, async ({ browser, api, guard, _guardStore }) => {
  test.setTimeout(120_000); const { installGuard } = await import('../fixtures.mjs'); const ctx = await browser.newContext({ baseURL: CUSTOMER_URL, viewport: { width: 390, height: 844 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' }); await installGuard(ctx, _guardStore); const page = await ctx.newPage(); if (u !== 'register') await signIn(page, (await apiRegister(await api('anon'))).session); const r = await monkey(page, `${CUSTOMER_URL}/${u}.html`, 90, 5000 + i * 91, CUSTOMER_URL); await ctx.close(); report(guard, r, `ลูกค้า ${u}`);
});
