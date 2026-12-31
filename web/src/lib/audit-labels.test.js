import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { actionLabel, actorName } from './audit-labels.js';

const dir = new URL('../../../server/src/', import.meta.url);
const files = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js'));

test('every action the server writes has a Thai name', () => {
  const found = new Set();
  for (const f of files) for (const [, expr] of readFileSync(new URL(f.replaceAll('\\', '/'), dir), 'utf8').matchAll(/action:\s*([^,\n]*(?:\?[^,\n]*)?)/g)) for (const [, a] of expr.matchAll(/'([A-Z][A-Z_]+)'/g)) found.add(a);
  assert.ok(found.size > 25, `พบแค่ ${found.size}`);
  assert.deepEqual([...found].filter((a) => actionLabel(a) === a), []);
});
test('who did it: staff, the customer, or the system', () => {
  assert.equal(actorName({ staff_name: 'แนน' }), 'แนน');
  assert.equal(actorName({ staff_name: null, new_value: { by: 'customer' } }), 'ลูกค้า');
  assert.equal(actorName({ staff_name: null }), '-');
});
