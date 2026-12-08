// คำตอบเรื่องสุขภาพจากฟอร์มสมัครของเว็บลูกค้า → ข้อความในช่อง allergies (ใช้ขึ้นคำเตือนตอนเปิด Session)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { healthToAllergies, healthSchema } from '../src/lib/health-answers.js';

const CHEM = 'แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี)';

test('chemical allergy with details', () => {
  assert.equal(healthToAllergies({ chemical_allergy: 'yes', chemical_details: 'แพ้ PPD' }), `${CHEM}: แพ้ PPD`);
});

test('chemical allergy without details says not specified', () => {
  assert.equal(healthToAllergies({ chemical_allergy: 'yes' }), `${CHEM}: ไม่ระบุ`);
});

test('product allergy details are trimmed', () => {
  assert.equal(healthToAllergies({ product_allergy: 'yes', product_details: ' แชมพู A ' }), 'แพ้ผลิตภัณฑ์: แชมพู A');
});

test('service allergies skip the "never" choices', () => {
  assert.equal(healthToAllergies({ service_allergies: ['ต่อขนตา', 'ไม่เคยแพ้', 'แวกซ์ขน', 'ไม่เคยรับบริการ'] }), 'แพ้จากบริการ: ต่อขนตา, แวกซ์ขน');
});

test('health conditions are kept', () => {
  assert.equal(healthToAllergies({ conditions: 'ตั้งครรภ์' }), 'โรคประจำตัว/ข้อควรระวัง: ตั้งครรภ์');
});

test('all "no" answers give no allergy', () => {
  assert.equal(healthToAllergies({ chemical_allergy: 'no', chemical_details: 'แพ้ PPD', product_allergy: 'no', service_allergies: ['ไม่เคยแพ้'], conditions: '  ' }), null);
});

test('missing answers give no allergy', () => {
  assert.equal(healthToAllergies(undefined), null);
  assert.equal(healthToAllergies(null), null);
  assert.equal(healthToAllergies({}), null);
});

test('several answers are joined in a fixed order', () => {
  assert.equal(healthToAllergies({ conditions: 'หอบหืด', chemical_allergy: 'yes' }), `${CHEM}: ไม่ระบุ\nโรคประจำตัว/ข้อควรระวัง: หอบหืด`);
});

test('schema rejects overly long details', () => {
  assert.equal(healthSchema.safeParse({ chemical_details: 'x'.repeat(501) }).success, false);
  assert.equal(healthSchema.safeParse({ service_allergies: Array(21).fill('a') }).success, false);
  assert.equal(healthSchema.safeParse({ chemical_allergy: 'maybe' }).success, false);
  assert.equal(healthSchema.safeParse({ chemical_allergy: 'yes', chemical_details: 'PPD' }).success, true);
});
