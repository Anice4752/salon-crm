// ทุกหน้าของเว็บลูกค้าใช้ข้อมูลจริงจาก Salon CRM (spec 2026-12-08 redesign ส่วนที่ 1)
// - ห้ามมีสคริปต์ข้อมูลทดลองของดีไซน์เดิม (mock / local-auth / local-data / booking-catalog / account-local / service-history-data)
// - ห้ามมีข้อความบอกว่าเป็นระบบทดลอง
// - config.js และ api-client.js ต้องโหลดก่อนสคริปต์ของหน้า
// - ทุกหน้าที่มี footer ต้องมีลิงก์โทรเบอร์ร้าน (099-239-9535) และ LINE ของจริง
// รัน: node --test customer-web/tests/*.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const scripts = (html) => [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1].split('?')[0]);
const BEFORE_CONFIG_OK = new Set(['animations.js']); // ไม่ใช้ API

test('there are pages to check', () => assert.ok(pages.length >= 10, pages.join(',')));

for (const page of pages) {
  const html = read(page);

  test(`${page}: no demo-data scripts`, () => {
    const bad = scripts(html).filter((s) => /mock-|local-auth|local-data|booking-catalog|account-local|service-history-data/.test(s));
    assert.deepEqual(bad, []);
  });

  test(`${page}: no demo wording`, () => {
    const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    assert.doesNotMatch(text, /ระบบทดลอง|ข้อมูลสมมติ|ไม่ส่งถึงร้าน|preview (mode|only|version|build)|โหมดตัวอย่าง/i);
  });

  test(`${page}: config.js and api-client.js load before page scripts`, () => {
    const list = scripts(html);
    const cfg = list.indexOf('config.js');
    const api = list.indexOf('api-client.js');
    assert.ok(cfg >= 0 && api > cfg, `config.js ก่อน api-client.js: ${list.join(', ')}`);
    const early = list.slice(0, cfg).filter((s) => !BEFORE_CONFIG_OK.has(s));
    assert.deepEqual(early, [], 'สคริปต์ที่โหลดก่อน config.js');
  });

  test(`${page}: every local script, stylesheet and page link exists`, () => {
    const refs = [...html.matchAll(/<(?:script|link|img)[^>]*\s(?:src|href)="([^"#?]+)[^"]*"/g), ...html.matchAll(/<a\s[^>]*href="([^"#?:]+\.html)[^"]*"/g)]
      .map((m) => m[1]).filter((r) => !/^(https?:)?\/\//.test(r));
    const missing = [...new Set(refs)].filter((r) => !fs.existsSync(path.join(ROOT, r)));
    assert.deepEqual(missing, []);
  });

  const footer = html.match(/<footer[\s\S]*?<\/footer>/);
  if (footer) {
    test(`${page}: footer has the shop phone and LINE`, () => {
      assert.match(footer[0], /href="tel:0992399535"/);
      assert.match(footer[0], /lin\.ee\/8wBuZTO/);
    });
  }
}

// สคริปต์ที่ไวยากรณ์พัง = ทั้งไฟล์ไม่ทำงานในเบราว์เซอร์ (เคยเกิดกับ table-picker.js ตอนแก้)
test('every local script parses', () => {
  const broken = fs.readdirSync(ROOT).filter((f) => f.endsWith('.js')).filter((f) => {
    try { new Function(fs.readFileSync(path.join(ROOT, f), 'utf8')); return false; } catch (e) { return !/import|export/.test(e.message); }
  });
  assert.deepEqual(broken, []);
});
