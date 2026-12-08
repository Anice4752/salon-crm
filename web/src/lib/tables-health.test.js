import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryText, healthAnswerRows, healthSourceText, tableText } from './tables-health.js';

test('appointment table label prefers the display name', () => {
  assert.equal(tableText({ table_number: 'T01', table_display_name: 'เตียงแว็กซ์' }), 'โต๊ะ เตียงแว็กซ์');
  assert.equal(tableText({ table_number: 'T01' }), 'โต๊ะ T01');
  assert.equal(tableText({ table_number: null }), null);
});

test('table categories: none set means every service', () => {
  const cats = [{ category_id: 1, category_name: 'ผม' }, { category_id: 2, category_name: 'เล็บ' }];
  assert.equal(categoryText(null, cats), 'รับทุกบริการ');
  assert.equal(categoryText([], cats), 'รับทุกบริการ');
  assert.equal(categoryText([2, 1], cats), 'ผม, เล็บ');
});

test('health record source in Thai', () => {
  assert.equal(healthSourceText('register'), 'ตอนสมัคร');
  assert.equal(healthSourceText('account'), 'แก้ไขเอง');
});

test('health answers become readable rows, skipping questions left blank', () => {
  assert.deepEqual(healthAnswerRows({ chemical_allergy: 'yes', chemical_details: 'แพ้ PPD', product_allergy: 'no', service_allergies: ['ไม่เคยแพ้'] }), [
    ['แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี)', 'แพ้ — แพ้ PPD'],
    ['แพ้ผลิตภัณฑ์', 'ไม่แพ้'],
    ['แพ้จากบริการ', 'ไม่เคยแพ้'],
  ]);
  assert.deepEqual(healthAnswerRows(null), []);
});
