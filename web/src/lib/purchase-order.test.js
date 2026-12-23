// ใบสั่งซื้อ: ปุ่ม "เติมสินค้าที่ต่ำกว่า Threshold" ต้องเพิ่มต่อท้าย ไม่ทับรายการที่กรอกไว้ — รัน: node --test web/src/lib/purchase-order.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addLowStock, lowStockLine, receivedText } from './purchase-order.js';

const shampoo = { product_id: 1, pack_size: 12, cost_price: 80 };
const color = { product_id: 2, pack_size: 1, cost_price: 250 };

test('low-stock line: pack when pack_size > 1, cost from product', () => {
  assert.deepEqual(lowStockLine(shampoo), { product_id: 1, unit_type: 'PACK', quantity_ordered: 1, unit_cost: 80 });
  assert.deepEqual(lowStockLine({ product_id: 3, pack_size: 1, cost_price: null }), { product_id: 3, unit_type: 'BASE', quantity_ordered: 1, unit_cost: 0 });
});

test('keeps rows already filled in and appends low-stock products', () => {
  const typed = { product_id: '7', unit_type: 'BASE', quantity_ordered: '5', unit_cost: '120' };
  const out = addLowStock([typed], [shampoo, color]);
  assert.equal(out.length, 3);
  assert.deepEqual(out[0], typed);
  assert.equal(out[1].product_id, 1);
  assert.equal(out[2].product_id, 2);
});

test('does not add a product that is already in the list (select value is a string)', () => {
  const typed = { product_id: '1', unit_type: 'PACK', quantity_ordered: '3', unit_cost: '75' };
  const out = addLowStock([typed], [shampoo, color]);
  assert.deepEqual(out.map((x) => Number(x.product_id)), [1, 2]);
  assert.deepEqual(out[0], typed);
});

test('pressing the button twice adds nothing new', () => {
  const once = addLowStock([], [shampoo, color]);
  assert.deepEqual(addLowStock(once, [shampoo, color]), once);
});

test('picking a product by hand fills unit and cost like the ⚡ button and keeps the typed quantity', async () => {
  const { lineForProduct, changeUnit, zeroCostLines } = await import('./purchase-order.js');
  const blank = { product_id: '', unit_type: 'PACK', quantity_ordered: 3, unit_cost: 0 };
  const single = { product_id: 9, pack_size: 1, cost_price: 40 };
  const pack = { product_id: 1, pack_size: 100, cost_price: 250 };
  assert.deepEqual(lineForProduct(blank, single), { product_id: '9', unit_type: 'BASE', quantity_ordered: 3, unit_cost: 40 });
  const line = lineForProduct(blank, pack);
  assert.equal(line.unit_cost, 250);
  assert.equal(changeUnit(line, 'BASE', pack).unit_cost, 2.5);
  assert.equal(changeUnit(changeUnit(line, 'BASE', pack), 'PACK', pack).unit_cost, 250);
  assert.equal(changeUnit({ ...line, unit_cost: '199' }, 'BASE', pack).unit_cost, '199'); // พิมพ์เอง: ไม่ทับ
  assert.deepEqual(zeroCostLines([blank, { ...line, unit_cost: '' }, line]), [2]);
});

test('the order page says how much of a line has arrived, in the unit it was ordered in', () => {
  const line = { unit_type: 'PACK', pack_size: 1000, quantity_ordered: 3 };
  assert.equal(receivedText({ ...line, quantity_received: 1000 }), 'รับแล้ว 1/3');
  assert.equal(receivedText({ ...line, quantity_received: 0 }), 'รับแล้ว 0/3');
  assert.equal(receivedText({ ...line, quantity_received: 333 }), 'รับแล้ว 0.33/3');
  assert.equal(receivedText({ unit_type: 'BASE', pack_size: 12, quantity_ordered: 5, quantity_received: 7 }), 'รับแล้ว 7/5');
});
