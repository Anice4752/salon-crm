// หน้าแรก: การ์ดบริการแต่ละหมวด "เริ่มต้น ฿<ราคาต่ำสุด>" จากระบบร้าน — รัน: node --test customer-web/tests/home.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load() {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'home.js'), 'utf8'), { window, document: { getElementById: () => null } });
  return window.MY88Home;
}

test('each category shows its lowest price, in catalog order, skipping empty categories', () => {
  const { categorySummaries } = load();
  const cat = {
    service_categories: [{ category_id: 2, category_name: 'เล็บ' }, { category_id: 1, category_name: 'ผม' }, { category_id: 9, category_name: 'ว่าง' }],
    services: [
      { service_id: 1, category_id: 1, price: 500 }, { service_id: 2, category_id: 1, price: '350' },
      { service_id: 3, category_id: 2, price: 290 }, { service_id: 4, category_id: null, price: 10 },
    ],
  };
  assert.deepEqual(JSON.parse(JSON.stringify(categorySummaries(cat))), [
    { id: 2, name: 'เล็บ', minPrice: 290 },
    { id: 1, name: 'ผม', minPrice: 350 },
  ]);
});
