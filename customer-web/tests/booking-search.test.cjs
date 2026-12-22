// จัดกลุ่ม/กรองบริการในช่อง "เลือกบริการ" ของหน้าจอง (booking-search.js)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
function load() { const window = {}; vm.runInNewContext(fs.readFileSync('booking-search.js', 'utf8'), { window }); const g = window.SalonBookingSearch.groupServices; return (...a) => JSON.parse(JSON.stringify(g(...a))); } // คนละ realm ของ vm → แปลงเป็นค่าธรรมดาก่อนเทียบ
const cats = [{ category_id: 2, category_name: 'ทำสี' }, { category_id: 1, category_name: 'ยืด' }, { category_id: 9, category_name: 'ว่าง' }];
const svc = [
  { service_id: 1, service_name: 'ยืดผมเคราติน', category_id: 1 },
  { service_id: 2, service_name: 'ทำสีแฟชั่น', category_id: 2 },
  { service_id: 3, service_name: 'Hair Spa', category_id: null },
  { service_id: 4, service_name: 'ทำสีปิดผมขาว', category_id: 2 },
  { service_id: 5, service_name: 'ดัดดิจิตอล', category_id: 77 },
];
const ids = (groups) => groups.flatMap((x) => x.services.map((s) => s.service_id));
test('groups by category order, other last, empty groups dropped', () => {
  const g = load()(svc, cats, '');
  assert.deepEqual(g.map((x) => [x.key, x.name, x.services.map((s) => s.service_id)]),
    [['2', 'ทำสี', [2, 4]], ['1', 'ยืด', [1]], ['other', 'อื่น ๆ', [3, 5]]]);
});
test('search matches name or category, trims and ignores case', () => {
  const groupServices = load();
  assert.deepEqual(ids(groupServices(svc, cats, '  ทำสี ')), [2, 4]);
  assert.deepEqual(ids(groupServices(svc, cats, 'ยืด')), [1]);
  assert.deepEqual(ids(groupServices(svc, cats, 'hair SPA')), [3]);
  assert.deepEqual(groupServices(svc, cats, 'ไม่มีจริง'), []);
});
test('everyday words with "ผม" find services named without it; unrelated words still find nothing', () => {
  const groupServices = load();
  assert.deepEqual(ids(groupServices(svc, cats, 'ทำสีผม')), [2, 4]);
  assert.deepEqual(ids(groupServices(svc, cats, 'ดัดผม')), [5]);
  assert.deepEqual(ids(groupServices(svc, cats, 'ผม')), [4, 1]); // the word itself: only real matches
  assert.deepEqual(groupServices(svc, cats, 'ทาสีเจล'), []);
});
