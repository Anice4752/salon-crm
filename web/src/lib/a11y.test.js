import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio, pageTitle } from './a11y.js';

test('contrastRatio follows WCAG relative luminance', () => {
  assert.equal(Math.round(contrastRatio([255, 255, 255], [0, 0, 0]) * 10) / 10, 21);
  assert.equal(Math.round(contrastRatio([119, 119, 119], [255, 255, 255]) * 100) / 100, 4.48);
  assert.equal(contrastRatio([10, 20, 30], [10, 20, 30]), 1);
  assert.equal(contrastRatio([0, 0, 0], [255, 255, 255]), contrastRatio([255, 255, 255], [0, 0, 0]));
});

test('pageTitle names each screen in Thai with the shop name', () => {
  assert.equal(pageTitle('/tables'), 'สถานะโต๊ะ · MY88 SALON');
  assert.equal(pageTitle('/customers/13'), 'โปรไฟล์ลูกค้า · MY88 SALON');
  assert.equal(pageTitle('/customers'), 'ลูกค้า · MY88 SALON');
  assert.equal(pageTitle('/sessions/5'), 'Session บริการ · MY88 SALON');
  assert.equal(pageTitle('/admin/products'), 'สินค้า & Threshold · MY88 SALON');
  assert.equal(pageTitle('/admin/vouchers'), 'Voucher (แพ็กเกจบริการ) · MY88 SALON');
  assert.equal(pageTitle('/c'), 'บัญชีของฉัน · MY88 SALON');
  assert.equal(pageTitle('/nope'), 'MY88 SALON');
});
