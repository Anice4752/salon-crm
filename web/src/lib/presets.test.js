import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderPresetsForBooking } from './presets.js';

const P = [{ preset_id: 1, service_id: 2 }, { preset_id: 2, service_id: 5 }, { preset_id: 3, service_id: 5 }];

test('matching presets come first, order otherwise kept', () => {
  const r = orderPresetsForBooking(P, 5);
  assert.deepEqual(r.map((p) => p.preset_id), [2, 3, 1]);
  assert.deepEqual(r.map((p) => p.matchesBooking), [true, true, false]);
});

test('no booked service keeps order and flags nothing', () => {
  const r = orderPresetsForBooking(P, null);
  assert.deepEqual(r.map((p) => p.preset_id), [1, 2, 3]);
  assert.deepEqual(r.map((p) => p.matchesBooking), [false, false, false]);
});

test('undefined presets gives empty list', () => {
  assert.deepEqual(orderPresetsForBooking(undefined, 5), []);
});
