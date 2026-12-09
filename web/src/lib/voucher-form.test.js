import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initVoucherForm, toVoucherBody } from './voucher-form.js';

test('new package form starts empty with 6 uses and 6 months', () => {
  const f = initVoucherForm();
  assert.equal(f.voucher_name, '');
  assert.equal(f.service_id, '');
  assert.equal(f.uses, '6');
  assert.equal(f.validity_months, '6');
});

test('editing a package fills the form as text', () => {
  const f = initVoucherForm({ voucher_name: 'ตัดผม 6 เดือน', service_id: 4, uses: 6, price: '5000.00', validity_months: 6, description: null });
  assert.deepEqual(f, { voucher_name: 'ตัดผม 6 เดือน', service_id: '4', uses: '6', price: '5000', validity_months: '6', description: '' });
});

test('editing an old-style voucher asks for a service', () => {
  const f = initVoucherForm({ voucher_name: 'Voucher 5,000', service_id: null, uses: null, price: '5000.00', validity_months: null, description: null });
  assert.equal(f.service_id, '');
  assert.equal(f.uses, '6');
  assert.equal(f.validity_months, '6');
  assert.equal(f.price, '5000');
});

test('body sent to the server uses numbers and trims the description', () => {
  assert.deepEqual(toVoucherBody({ voucher_name: ' ตัดผม ', service_id: '4', uses: '6', price: '5000', validity_months: '6', description: '  ใช้ได้เดือนละ 1 ครั้ง ' }),
    { voucher_name: ' ตัดผม ', service_id: 4, uses: 6, price: 5000, validity_months: 6, description: 'ใช้ได้เดือนละ 1 ครั้ง' });
  assert.equal(toVoucherBody({ voucher_name: 'x', service_id: '', uses: '', price: '', validity_months: '', description: '' }).service_id, undefined);
});
