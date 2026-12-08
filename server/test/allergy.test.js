// ประวัติแพ้สารเคมี: คำตอบแบบ "ไม่มี/ไม่แพ้/None" ต้องไม่ทำให้ขึ้นแถบเตือนแพ้สาร
import 'dotenv/config';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAllergies } from '../src/lib/allergy.js';

test('clears no-allergy phrases', () => {
  for (const p of ['-', 'ไม่มี', 'ไม่แพ้', 'ไม่มีแพ้', 'ไม่มีแพ้อะไร', 'ไม่แพ้อะไร', 'ไม่มีประวัติแพ้', 'none', 'no', 'n/a', 'na', 'nil']) {
    assert.equal(normalizeAllergies(p), null, p);
  }
});

test('ignores case and surrounding spaces', () => {
  for (const p of ['  None ', 'NO', ' ไม่มี ']) assert.equal(normalizeAllergies(p), null, p);
});

test('empty or missing becomes null', () => {
  for (const p of ['', '   ', null, undefined]) assert.equal(normalizeAllergies(p), null, String(p));
});

test('keeps real allergies trimmed', () => {
  assert.equal(normalizeAllergies(' แพ้ PPD '), 'แพ้ PPD');
});

test('keeps text that only contains a phrase', () => {
  assert.equal(normalizeAllergies('ไม่มีแพ้ แต่ผิวแพ้ง่าย'), 'ไม่มีแพ้ แต่ผิวแพ้ง่าย');
});

// ลูกค้าไม่แก้ช่อง allergies ผ่าน /api/me แล้ว (spec redesign ส่วนที่ 4) — พฤติกรรมใหม่อยู่ใน health-records.test.js
