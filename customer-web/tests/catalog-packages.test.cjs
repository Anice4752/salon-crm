// แพ็กเกจบริการบนเว็บลูกค้า: บรรทัดสรุปและเงินที่ประหยัด
// รัน: node --test customer-web/tests/catalog-packages.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadCatalog() {
  const window = { SalonApi: { api: async () => ({}) } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'catalog.js'), 'utf8'), { window, document: {} });
  return window.SalonCatalog;
}

const pkg = { voucher_name: 'แพ็กเกจตัดผม', service_name: 'ตัดผม', uses: 6, validity_months: 6, price: '5000.00', regular_price: '6600.00', description: 'ใช้ได้เดือนละ 1 ครั้ง' };

test('package lines show service, uses, months and the description', () => {
  assert.deepEqual([...loadCatalog().packageLines(pkg)], ['ตัดผม 6 ครั้ง', 'อายุ 6 เดือน', 'ใช้ได้เดือนละ 1 ครั้ง']);
});

test('package lines leave out an empty description', () => {
  assert.deepEqual([...loadCatalog().packageLines({ ...pkg, description: null })], ['ตัดผม 6 ครั้ง', 'อายุ 6 เดือน']);
});

test('savings is the regular price minus the package price', () => {
  const C = loadCatalog();
  assert.equal(C.savings(pkg), 1600);
  assert.equal(C.savings({ ...pkg, price: '7000' }), -400);
});

test('the old A/B/C voucher text is gone', () => {
  assert.equal(loadCatalog().voucherOptions, undefined);
});
