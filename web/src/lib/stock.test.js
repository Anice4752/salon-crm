import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adjustAmount } from './stock.js';

const bottle = { unit: 'ml', pack_unit: 'ขวด', pack_size: 1000 };

test('receiving counts in bottles when ticked', () => {
  assert.deepEqual(adjustAmount(bottle, { type: 'PURCHASE', quantity: '2', packs: true }), { usePack: true, base: 2000 });
});

test('discarding damaged stock can also be counted in bottles', () => {
  assert.deepEqual(adjustAmount(bottle, { type: 'DAMAGE', quantity: '1', packs: true }), { usePack: true, base: 1000 });
});

test('adjusting down in bottles keeps the minus sign', () => {
  assert.deepEqual(adjustAmount(bottle, { type: 'ADJUST', quantity: '-0.5', packs: true }), { usePack: true, base: -500 });
});

test('unticking bottles uses the small unit as typed', () => {
  assert.deepEqual(adjustAmount(bottle, { type: 'DAMAGE', quantity: '30', packs: false }), { usePack: false, base: 30 });
});

test('products without a pack size always use the small unit', () => {
  for (const p of [{ unit: 'ml', pack_unit: null, pack_size: null }, { unit: 'หลอด', pack_unit: 'หลอด', pack_size: 1 }]) {
    assert.deepEqual(adjustAmount(p, { type: 'DAMAGE', quantity: '3', packs: true }), { usePack: false, base: 3 });
  }
});

test('pack size from the API as a string still multiplies correctly', () => {
  assert.deepEqual(adjustAmount({ ...bottle, pack_size: '500.00' }, { type: 'DAMAGE', quantity: '2', packs: true }), { usePack: true, base: 1000 });
});
