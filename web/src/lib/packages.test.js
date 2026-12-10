import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoVoucher, cardSummary, packageSavings, usableForBill } from './packages.js';

test('savings = service price x uses - package price', () => {
  assert.deepEqual(packageSavings({ servicePrice: 2200, uses: 6, price: 5000 }), { regular: 13200, savings: 8200 });
  assert.deepEqual(packageSavings({ servicePrice: '400.00', uses: '3', price: '1500' }), { regular: 1200, savings: -300 });
  assert.equal(packageSavings({ servicePrice: undefined, uses: 6, price: 5000 }), null, 'no service picked yet');
});

test('card summary shows service and uses left, old cards say so', () => {
  assert.equal(cardSummary({ service_name: 'ตัดผม', remaining_treatments: '4.0', total_uses: 6 }), 'ตัดผม · เหลือ 4/6 ครั้ง');
  assert.equal(cardSummary({ legacy: true, voucher_name: 'Voucher 5,000' }), 'Voucher 5,000 · แบบเดิม — ใช้ไม่ได้แล้ว');
});

test('the card picked for a bill must match a service line', () => {
  const cards = [
    { customer_voucher_id: 1, usable: true, service_id: 7 },
    { customer_voucher_id: 2, usable: false, service_id: 9 },
    { customer_voucher_id: 3, usable: true, service_id: 9 },
  ];
  const lines = [{ item_type: 'PRODUCT', product_id: 9 }, { item_type: 'SERVICE', service_id: 9 }];
  assert.equal(usableForBill(cards, lines)?.customer_voucher_id, 3);
  assert.equal(usableForBill(cards, [{ item_type: 'SERVICE', service_id: 1 }]), undefined);
  assert.equal(usableForBill(undefined, lines), undefined);
});

test('checkout picks a usable package once, but never overrides the staff choice (incl. "none")', () => {
  const cards = [{ customer_voucher_id: 5, usable: true, service_id: 7 }];
  const lines = [{ item_type: 'SERVICE', service_id: 7 }];
  assert.equal(autoVoucher(cards, lines, { current: '', touched: false }), 5, 'first open: pick it');
  assert.equal(autoVoucher(cards, lines, { current: null, touched: false }), 5, 'mobile uses null for none');
  assert.equal(autoVoucher(cards, lines, { current: '', touched: true }), null, 'staff chose none: keep none');
  assert.equal(autoVoucher(cards, lines, { current: '9', touched: false }), null, 'already chosen: keep it');
  assert.equal(autoVoucher(cards, [{ item_type: 'PRODUCT', product_id: 1 }], { current: '', touched: false }), null, 'no matching service');
  assert.equal(autoVoucher(undefined, lines, { current: '', touched: false }), null, 'cards not loaded yet');
});
