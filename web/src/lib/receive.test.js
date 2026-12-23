import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addOne, codeProblem, counted, defaultUnit, findByCode, newReceiptId, review, scanGate, setQty, setUnit, shopCode, toItems, unitSize } from './receive.js';

const cream = { product_id: 12, product_name: 'ครีมยืด', unit: 'ml', pack_unit: 'ขวด', pack_size: 1000, barcode: '8850000000012' };
const tube = { product_id: 3, product_name: 'สีผม', unit: 'หลอด', pack_unit: 'กล่อง', pack_size: 12, barcode: '012345678905' };
const comb = { product_id: 4, product_name: 'หวี', unit: 'ชิ้น', pack_unit: null, pack_size: 1, barcode: null };
const products = [cream, tube, comb];

test('a code is found by bar code, by the 12/13 digit form of the same code, and by the shop QR', () => {
  assert.equal(findByCode(products, ' 8850000000012 '), cream);
  assert.equal(findByCode(products, '0012345678905'), tube);
  assert.equal(findByCode([{ ...tube, barcode: '0012345678905' }], '012345678905').product_id, 3);
  assert.equal(shopCode(12), 'MY88-0012');
  assert.equal(findByCode(products, 'my88-0012'), cream);
  assert.equal(findByCode(products, 'MY88-9999'), undefined);
  assert.equal(findByCode(products, ''), undefined);
  assert.equal(findByCode(products, '4'), undefined); // เลขสินค้าเฉย ๆ ไม่ใช่บาร์โค้ด
});

test('codes that can never be a product code explain what to do instead', () => {
  assert.match(codeProblem('https://brand.example/p/1'), /บาร์โค้ดแบบแท่ง/);
  assert.match(codeProblem('WWW.brand.example'), /บาร์โค้ดแบบแท่ง/);
  assert.match(codeProblem('x'.repeat(51)), /บาร์โค้ดแบบแท่ง/);
  assert.match(codeProblem('MY88-9999'), /QR ของร้าน/);
  assert.equal(codeProblem('8850000000012'), null);
});

test('one scan is one bottle for liquids and one piece for the rest', () => {
  assert.equal(defaultUnit(cream), 'PACK'); assert.equal(defaultUnit(tube), 'BASE'); assert.equal(defaultUnit(comb), 'BASE');
  assert.equal(unitSize(cream, 'PACK'), 1000); assert.equal(unitSize(cream, 'BASE'), 1); assert.equal(unitSize(comb, 'PACK'), 1);
});

test('counting: scanning again adds one to the same row; typed amounts and units; sent in base units', () => {
  let c = addOne([], cream); c = addOne(c, tube); c = addOne(c, cream);
  assert.deepEqual(c.map((x) => [x.product_id, x.unit, x.qty]), [[3, 'BASE', 1], [12, 'PACK', 2]]);
  c = setUnit(c, 3, 'PACK');
  assert.deepEqual(toItems(c, products), [{ product_id: 3, quantity: 12 }, { product_id: 12, quantity: 2000 }]);
  c = setQty(c, 12, '0.5');
  assert.deepEqual(toItems(c, products)[1], { product_id: 12, quantity: 500 });
  assert.equal(addOne(setQty(c, 12, ''), cream).find((x) => x.product_id === 12).qty, 1); // ช่องว่าง + สแกน = 1
});

test('amounts are shown the way people count them: bottles for liquids, pieces for the rest', () => {
  assert.equal(counted(cream, 2000), '2 ขวด'); assert.equal(counted(cream, 2500), '2.5 ขวด'); assert.equal(counted(cream, 0), '0 ขวด');
  assert.equal(counted(cream, 333), '333 ml'); // ไม่ลงตัวเป็นขวด บอกเป็น ml ตรง ๆ
  assert.equal(counted(tube, 14), '14 หลอด'); assert.equal(counted(undefined, 5, 'ชิ้น'), '5 ชิ้น');
});

test('rows with nothing in them are not sent', () => {
  assert.deepEqual(toItems([{ product_id: 3, unit: 'BASE', qty: '' }, { product_id: 4, unit: 'BASE', qty: 0 }], products), []);
});

test('comparing with the order: complete, short, over, not ordered; what came earlier is not expected again', () => {
  const order = { items: [
    { product_id: 12, product_name: 'ครีมยืด', unit: 'ml', ordered: 3000, received: 1000 },
    { product_id: 3, product_name: 'สีผม', unit: 'หลอด', ordered: 12, received: 0 },
    { product_id: 7, product_name: 'ผงฟอก', unit: 'g', ordered: 500, received: 0 },
    { product_id: 8, product_name: 'ครบแล้ว', unit: 'g', ordered: 500, received: 500 },
  ] };
  const r = review(order, [{ product_id: 12, unit: 'PACK', qty: 2 }, { product_id: 3, unit: 'BASE', qty: 14 }, { product_id: 4, unit: 'BASE', qty: 1 }], products);
  const short = (l) => l.map((x) => [x.product_id, x.counted, x.expected]);
  assert.deepEqual(short(r.full), [[12, 2000, 2000]]);
  assert.deepEqual(short(r.short), [[7, 0, 500]]);
  assert.deepEqual(short(r.over), [[3, 14, 12]]);
  assert.deepEqual(short(r.extra), [[4, 1, 0]]);
});

test('without an order everything counted is simply received', () => {
  const r = review(null, [{ product_id: 4, unit: 'BASE', qty: 2 }], products);
  assert.deepEqual([r.full.length, r.short.length, r.over.length, r.extra.length], [1, 0, 0, 0]);
  assert.equal(r.full[0].product_name, 'หวี');
});

test('holding one bottle in front of the camera counts once; taking it away and back counts again', () => {
  const gate = scanGate();
  assert.equal(gate('A', 0), false); // เห็นครั้งเดียวอาจอ่านผิด ต้องเห็นซ้ำ
  assert.equal(gate('A', 120), true);
  for (let t = 240; t < 9000; t += 120) assert.equal(gate('A', t), false);
  assert.equal(gate('A', 11000), false); assert.equal(gate('A', 11120), true);
});

test('two codes in turn: a wobble back to the first one is not a new bottle, a single misread is ignored', () => {
  const gate = scanGate();
  gate('A', 0); assert.equal(gate('A', 100), true);
  assert.equal(gate('X', 200), false); // อ่านเพี้ยนครั้งเดียว
  assert.equal(gate('B', 300), false); assert.equal(gate('B', 400), true);
  assert.equal(gate('A', 500), false); assert.equal(gate('A', 600), false);
  assert.equal(gate('X', 5000), false);
});

test('a receipt number is a uuid also where crypto.randomUUID is missing (http on the shop network)', () => {
  const re = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  assert.match(newReceiptId(), re);
  const only = { getRandomValues: (a) => crypto.getRandomValues(a) };
  assert.match(newReceiptId(only), re); assert.notEqual(newReceiptId(only), newReceiptId(only));
});
