import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barcodeAdvice, checkDigit, ean13Bits, newShopBarcode } from './barcode.js';

const products = [{ product_id: 1, product_name: 'ครีมยืด', barcode: '8850999320014' }, { product_id: 2, product_name: 'หวี', barcode: '012345678905' }, { product_id: 3, product_name: 'ผ้า', barcode: null }];
const say = (v, id) => barcodeAdvice(v, products, id);

test('the last digit is worked out from the others (real EAN-13, EAN-8, UPC-A and carton codes)', () => {
  assert.equal(checkDigit('400638133393'), '1'); assert.equal(checkDigit('9638507'), '4');
  assert.equal(checkDigit('03600029145'), '2'); assert.equal(checkDigit('1061414100041'), '5');
});

test('empty is allowed; a complete correct number says so', () => {
  assert.equal(say('').level, 'none');
  for (const [v, n] of [['4006381333931', 13], ['96385074', 8], ['036000291452', 12], ['10614141000415', 14]]) { const a = say(v); assert.equal(a.level, 'ok', v); assert.match(a.text, new RegExp(`${n} หลัก`)); }
});

test('too short or too long says how many digits are missing or extra', () => {
  assert.equal(say('885123').level, 'warn'); assert.match(say('885123').text, /มี 6 หลัก.*ขาดอีก 7 หลัก/);
  assert.match(say('400638133393100').text, /มี 15 หลัก.*เกินมา 2 หลัก/);
});

test('twelve digits without the last one: the last digit is offered', () => {
  const a = say('400638133393');
  assert.equal(a.level, 'warn'); assert.match(a.text, /ขาดหลักสุดท้าย/); assert.equal(a.fix, '4006381333931');
});

test('a wrong last digit is caught and the right number offered', () => {
  const a = say('4006381333935');
  assert.equal(a.level, 'warn'); assert.match(a.text, /หลักสุดท้าย.*1/); assert.equal(a.fix, '4006381333931');
});

test('a number used by another product cannot be saved, also in its 12/13 digit form; its own number is fine', () => {
  assert.equal(say('8850999320014').level, 'error'); assert.match(say('8850999320014').text, /ครีมยืด/);
  assert.equal(say('0012345678905').level, 'error');
  assert.notEqual(say('8850999320014', 1).level, 'error');
});

test('shop QR codes, web links and Thai letters are explained', () => {
  assert.equal(say('MY88-0001').level, 'error'); assert.equal(say('https://a.b/c').level, 'error');
  assert.equal(say('ครีม01').level, 'error'); assert.equal(say('12 34').level, 'error');
  assert.equal(say('ABC-123').level, 'ok');
});

test('a new shop number: 13 digits, starts with 20, valid, and never one that is in use', () => {
  const first = newShopBarcode(products);
  assert.equal(first, '2000000000015');
  const next = newShopBarcode([...products, { product_id: 4, barcode: first }]);
  assert.match(next, /^20\d{11}$/); assert.notEqual(next, first); assert.equal(say(next).level, 'ok');
  assert.equal(newShopBarcode([{ barcode: first }, { barcode: '2000000000039' }]), '2000000000046'); // ต่อจากเลขมากสุด ไม่เอาเลขที่เคยใช้กลับมา
});

test('the bars are the EAN-13 pattern: 95 modules with guards; nothing for a number that is not valid', () => {
  const b = ean13Bits('4006381333931');
  assert.equal(b.length, 95); assert.match(b, /^101/); assert.match(b, /101$/); assert.equal(b.slice(45, 50), '01010');
  assert.equal(ean13Bits('036000291452').length, 95); // UPC พิมพ์เป็น EAN ที่เติม 0
  assert.equal(ean13Bits('4006381333935'), null); assert.equal(ean13Bits('ABC'), null); assert.equal(ean13Bits(null), null);
});
