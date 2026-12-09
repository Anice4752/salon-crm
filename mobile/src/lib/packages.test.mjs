// แพ็กเกจบริการในแอปพนักงาน/ลูกค้า — รัน: node --test mobile/src/lib/packages.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardSummary, usableForBill } from './packages.js';

test('card summary shows service and uses left, old cards say so', () => {
  assert.equal(cardSummary({ service_name: 'ตัดผม', remaining_treatments: '4.0', total_uses: 6 }), 'ตัดผม · เหลือ 4/6 ครั้ง');
  assert.equal(cardSummary({ legacy: true, voucher_name: 'Voucher 5,000' }), 'Voucher 5,000 · แบบเดิม — ใช้ไม่ได้แล้ว');
});

test('the card picked for a bill must match a service line', () => {
  const cards = [{ customer_voucher_id: 1, usable: true, service_id: 7 }, { customer_voucher_id: 3, usable: true, service_id: 9 }];
  assert.equal(usableForBill(cards, [{ item_type: 'SERVICE', service_id: 9 }])?.customer_voucher_id, 3);
  assert.equal(usableForBill(cards, [{ item_type: 'PRODUCT', product_id: 7 }]), undefined);
  assert.equal(usableForBill(null, []), undefined);
});
