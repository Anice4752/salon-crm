import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultStylist } from './stylist.js';

test('a stylist on their own phone is chosen automatically', () => assert.equal(defaultStylist({ role: 'staff', sub: 5 }), '5'));
test('the shop computer (admin/manager) must choose: never credited silently', () => {
  assert.equal(defaultStylist({ role: 'admin', sub: 1 }), '');
  assert.equal(defaultStylist({ role: 'manager', sub: 2 }), '');
});
test('the booked or table stylist wins over the logged-in account', () => assert.equal(defaultStylist({ role: 'staff', sub: 5 }, 7), '7'));
test('a stylist who no longer works here is not preselected', () => assert.equal(defaultStylist({ role: 'admin', sub: 1 }, 7, [{ staff_id: 5 }]), ''));
