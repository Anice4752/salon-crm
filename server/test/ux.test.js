import { test } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { parse } from '../src/lib/validate.js';

const catchErr = (fn) => { try { fn(); } catch (e) { return e; } assert.fail('expected throw'); };

test('zod messages are Thai, not English', () => {
  const e = catchErr(() => parse(z.object({ customer_name: z.string().min(1) }), { customer_name: '' }));
  assert.equal(e.status, 400);
  assert.doesNotMatch(e.details[0].message, /[A-Za-z]{4,}/);
});

test('field paths are shown with Thai labels', () => {
  const e = catchErr(() => parse(z.object({ phone: z.string().regex(/^0\d{8,9}$/, 'เบอร์โทรไม่ถูกต้อง') }), { phone: '1' }));
  assert.equal(e.details[0].path, 'เบอร์โทร');
});

test('missing required field gives Thai message', () => {
  const e = catchErr(() => parse(z.object({ service_id: z.coerce.number().int() }), {}));
  assert.equal(e.details[0].path, 'บริการ');
  assert.doesNotMatch(e.details[0].message, /[A-Za-z]{4,}/);
});
