import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryText, startTableChoice, healthAnswerRows, healthSourceText, tableText } from './tables-health.js';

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

test('start service: defaults to the table the customer booked when it is free', () => {
  const free = [{ table_number: 'T01' }, { table_number: 'T03', display_name: 'เตียงแว็กซ์ 1' }];
  const r = startTableChoice({ table_number: 'T03' }, free);
  assert.equal(r.defaultValue, 'T03');
  assert.deepEqual(r.options[1], { value: 'T03', label: 'โต๊ะ T03 — เตียงแว็กซ์ 1' });
});

test('start service: booked table busy or none booked -> first free table', () => {
  const free = [{ table_number: 'T02' }];
  assert.equal(startTableChoice({ table_number: 'T03' }, free).defaultValue, 'T02');
  assert.equal(startTableChoice({ table_number: null }, free).defaultValue, 'T02');
  assert.deepEqual(startTableChoice({}, free).options, [{ value: 'T02', label: 'โต๊ะ T02' }]);
});

test('start service: a table kept for somebody else is marked and is not the first suggestion', () => {
  const kept = { table_number: 'T01', status: 'RESERVED', next_appointment: { appointment_id: 9, due: true, time: '14:00', customer_name: 'คุณเอ' } };
  const noted = { table_number: 'T02', status: 'RESERVED', is_reserved: true, reserved_note: 'คุณบี' };
  const r = startTableChoice({ appointment_id: 1, table_number: null }, [kept, noted, { table_number: 'T03', status: 'FREE' }]);
  assert.equal(r.defaultValue, 'T03');
  assert.deepEqual(r.options.map((o) => o.label), ['โต๊ะ T01 (จองไว้ 14:00 คุณเอ)', 'โต๊ะ T02 (จองไว้ คุณบี)', 'โต๊ะ T03']);
  const own = startTableChoice({ appointment_id: 9, table_number: 'T01' }, [kept]);
  assert.equal(own.defaultValue, 'T01'); assert.equal(own.options[0].label, 'โต๊ะ T01');
  assert.equal(startTableChoice({ appointment_id: 1 }, [kept]).defaultValue, 'T01'); // เหลือแต่โต๊ะที่จองไว้
});
