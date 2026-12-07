import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formulaChanges, formulaError } from './formula.js';

const orig = [{ product_id: 1, product_name: 'ครีมดัด', unit: 'ml', quantity_used: 30 }, { product_id: 2, product_name: 'น้ำยาโกรกดัด', unit: 'ml', quantity_used: 15 }];

test('formulaChanges lists only changed, removed and added products', () => {
  const rows = [{ product_id: 1, product_name: 'ครีมดัด', unit: 'ml', quantity: '50' }, { product_id: 3, product_name: 'คอนดิชั่นเนอร์', unit: 'ml', quantity: '5' }];
  assert.deepEqual(formulaChanges(orig, rows), [
    { product_id: 1, product_name: 'ครีมดัด', unit: 'ml', from: 30, to: 50, delta: 20 },
    { product_id: 2, product_name: 'น้ำยาโกรกดัด', unit: 'ml', from: 15, to: 0, delta: -15 },
    { product_id: 3, product_name: 'คอนดิชั่นเนอร์', unit: 'ml', from: 0, to: 5, delta: 5 },
  ]);
});

test('formulaChanges is empty when nothing changed and rounds decimals', () => {
  assert.deepEqual(formulaChanges(orig, [{ product_id: 2, quantity: '15' }, { product_id: 1, quantity: '30.00' }]), []);
  assert.equal(formulaChanges([{ product_id: 1, quantity_used: 12.5 }], [{ product_id: 1, quantity: '20.25' }])[0].delta, 7.75);
});

test('formulaError rejects an empty list and amounts that are not above 0', () => {
  assert.equal(formulaError([]), 'เพิ่มสินค้าอย่างน้อย 1 รายการ');
  assert.equal(formulaError([{ product_id: 1, quantity: '0' }]), 'จำนวนต้องมากกว่า 0');
  assert.equal(formulaError([{ product_id: 1, quantity: '' }]), 'จำนวนต้องมากกว่า 0');
  assert.equal(formulaError([{ product_id: 1, quantity: 'abc' }]), 'จำนวนต้องมากกว่า 0');
  assert.equal(formulaError([{ product_id: 1, quantity: '2.5' }]), null);
});
