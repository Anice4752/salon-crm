// ฟอร์มในกล่อง: รู้ว่ามีข้อมูลที่ยังไม่บันทึกไหม (ถามก่อนปิดกล่อง) — รัน: node --test web/src/lib/draft.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formDirty, nextDraft } from './draft.js';

test('nothing open or nothing changed = not dirty', () => {
  assert.equal(formDirty(null, null), false);
  const base = { name: '', items: [{ product_id: '', qty: '' }] };
  assert.equal(formDirty(base, { name: '', items: [{ product_id: '', qty: '' }] }), false);
});

test('typing, adding a row or ticking a box = dirty', () => {
  const base = { name: '', items: [{ product_id: '' }], active: true };
  assert.equal(formDirty(base, { ...base, name: 'ก' }), true);
  assert.equal(formDirty(base, { ...base, items: [...base.items, { product_id: '' }] }), true);
  assert.equal(formDirty(base, { ...base, active: false }), true);
});

test('typing then deleting back to the start = not dirty', () => {
  const base = { name: 'แชมพู' };
  assert.equal(formDirty(base, { name: 'แชมพู' }), false);
});

test('opening sets the baseline, edits keep it, closing clears it', () => {
  let s = { f: null, base: null };
  s = nextDraft(s, { name: '' });
  assert.deepEqual(s, { f: { name: '' }, base: { name: '' } });
  s = nextDraft(s, (cur) => ({ ...cur, name: 'x' }));
  assert.deepEqual(s, { f: { name: 'x' }, base: { name: '' } });
  assert.equal(formDirty(s.base, s.f), true);
  s = nextDraft(s, null);
  assert.deepEqual(s, { f: null, base: null });
  s = nextDraft(s, { name: 'แก้ไข' });
  assert.equal(formDirty(s.base, s.f), false, 'reopening starts clean');
});
