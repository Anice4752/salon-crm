// สีของแอปมือถือต้องอ่านออก: ตัวหนังสือ ≥ 4.5:1, ขอบช่องกรอก ≥ 3:1 (WCAG) — รัน: node --test mobile/src/lib/palette.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio } from '../../../web/src/lib/a11y.js';
import { C } from './palette.js';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const r = (a, b) => contrastRatio(rgb(a), rgb(b));

test('text colours are readable on their backgrounds', () => {
  const pairs = [
    ['muted on white', C.muted, C.white], ['muted on screen bg', C.muted, C.bg], ['muted on badge bg', C.muted, C.border],
    ['placeholder on white', C.placeholder, C.white], ['green on white', C.green, C.white], ['green on greenBg', C.green, C.greenBg],
    ['red on redBg', C.red, C.redBg], ['amber on amberBg', C.amber, C.amberBg], ['brand on white', C.brand, C.white],
    ['white on brand', C.white, C.brand], ['light text on brand card', C.onBrandMuted, C.brand], ['text on bg', C.text, C.bg],
  ];
  for (const [name, fg, bg] of pairs) assert.ok(r(fg, bg) >= 4.5, `${name}: ${r(fg, bg).toFixed(2)}`);
});

test('input border is visible (≥ 3:1)', () => {
  assert.ok(r(C.field, C.white) >= 3, `field ${r(C.field, C.white).toFixed(2)}`);
});
