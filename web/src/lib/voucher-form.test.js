import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initVoucherForm, recalcVoucherTotal, updateVoucherForm } from './voucher-form.js';

const v3500 = { voucher_name: 'Voucher 3,500', price: '3500.00', opt_a_credit: '3675.00', opt_b_product_credit: '245.00', opt_b_total_value: '3745.00', opt_c_treatments: '1.0', validity_years: 1 };
const typeIn = (f, ...pairs) => pairs.reduce((cur, [k, v]) => updateVoucherForm(cur, k, v), f);

test('new voucher: total follows price + product credit', () => {
  const f = typeIn(initVoucherForm(), ['price', '4000'], ['opt_b_product_credit', '300']);
  assert.equal(f.opt_b_total_value, '4300');
  assert.equal(typeIn(f, ['price', '5000']).opt_b_total_value, '5300');
});

test('editing a voucher still recalculates the total when price or credit changes', () => {
  const f = initVoucherForm(v3500);
  assert.equal(f.opt_b_total_value, '3745');
  assert.equal(typeIn(f, ['price', '4000']).opt_b_total_value, '4245');
  assert.equal(typeIn(f, ['price', '4000'], ['opt_b_product_credit', '500']).opt_b_total_value, '4500');
});

test('clearing price or credit clears the calculated total instead of keeping the old one', () => {
  const f = typeIn(initVoucherForm(), ['price', '4000'], ['opt_b_product_credit', '300']);
  assert.equal(typeIn(f, ['opt_b_product_credit', '']).opt_b_total_value, '');
  assert.equal(typeIn(f, ['price', '']).opt_b_total_value, '');
});

test('a total typed by hand is kept, and can be recalculated on request', () => {
  const f = typeIn(initVoucherForm(), ['price', '4000'], ['opt_b_product_credit', '300'], ['opt_b_total_value', '4400'], ['price', '5000']);
  assert.equal(f.opt_b_total_value, '4400');
  assert.equal(f.autoTotal, false);
  const r = recalcVoucherTotal(f);
  assert.equal(r.opt_b_total_value, '5300');
  assert.equal(r.autoTotal, true);
  assert.equal(typeIn(r, ['price', '6000']).opt_b_total_value, '6300');
});

test('editing a voucher whose total was set by hand keeps it manual', () => {
  const f = initVoucherForm({ ...v3500, opt_b_total_value: '3800.00' });
  assert.equal(f.autoTotal, false);
  assert.equal(typeIn(f, ['price', '4000']).opt_b_total_value, '3800');
});

test('decimal amounts add up without floating point noise', () => {
  const f = typeIn(initVoucherForm(), ['price', '0.1'], ['opt_b_product_credit', '0.2']);
  assert.equal(f.opt_b_total_value, '0.3');
});
