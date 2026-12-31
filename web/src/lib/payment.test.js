import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cashStatus, paymentBody, paymentText, splitPayments } from './payment.js';

test('split: the second method pays the rest', () => {
  assert.deepEqual(splitPayments(1000, { first: 'CASH', second: 'PROMPTPAY', amount: '300' }), { payments: [{ method: 'CASH', amount: 300 }, { method: 'PROMPTPAY', amount: 700 }] });
  assert.deepEqual(splitPayments(100.5, { first: 'CASH', second: 'TRANSFER', amount: '50.2' }).payments[1].amount, 50.3);
});
test('split: refused when empty, zero, not less than the total, or the same method twice', () => {
  for (const amount of ['', '0', '1000', '1200', '-5']) assert.ok(splitPayments(1000, { first: 'CASH', second: 'TRANSFER', amount }).error, amount);
  assert.ok(splitPayments(1000, { first: 'CASH', second: 'CASH', amount: '5' }).error);
});
test('cash: change, short, and blank = not recorded', () => {
  assert.deepEqual(cashStatus(850, '1000'), { received: 1000, change: 150 });
  assert.equal(cashStatus(850, '800').short, 50);
  assert.deepEqual(cashStatus(850, ''), {});
});
test('body: only what applies to the chosen method is sent', () => {
  assert.deepEqual(paymentBody(850, { method: 'CASH', received: '1000' }), { payment_method: 'CASH', cash_received: 1000 });
  assert.deepEqual(paymentBody(850, { method: 'TRANSFER', received: '1000' }), { payment_method: 'TRANSFER' });
  assert.deepEqual(paymentBody(0, { method: 'SPLIT', split: {}, received: '' }), { payment_method: 'VOUCHER' });
  assert.deepEqual(paymentBody(850, { method: 'SPLIT', split: { first: 'CASH', second: 'PROMPTPAY', amount: '350' }, received: '500' }),
    { payments: [{ method: 'CASH', amount: 350 }, { method: 'PROMPTPAY', amount: 500 }], cash_received: 500 });
});
test('text of a paid bill', () => {
  assert.equal(paymentText({ payment_method: 'CASH' }), 'เงินสด');
  assert.equal(paymentText({ payment_method: 'SPLIT', payments: [{ payment_method: 'CASH', amount: '300.00' }, { payment_method: 'TRANSFER', amount: '700.00' }] }), 'เงินสด ฿300 + โอนเงิน ฿700');
});
