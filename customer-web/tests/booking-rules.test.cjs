// กติกาเวลาจองฝั่งเว็บ (ตรงกับ server): เวลาเปิดรายวัน, บริการต้องเสร็จก่อนร้านปิด, ช่างไม่ว่าง, ร่างการจองรวมโต๊ะ
// รัน: node --test customer-web/tests/booking-rules.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../booking-rules.js');

const DEFAULT_HOURS = [{ open: '13:00', close: '20:00' }, ...Array.from({ length: 6 }, () => ({ open: '10:00', close: '20:00' }))];

test('Sunday opens at 13:00 and a 3-hour service must start by 17:00', () => {
  const slots = R.slotsFor('2026-12-13', DEFAULT_HOURS, 180);
  assert.equal(slots[0], '13:00');
  assert.equal(slots.at(-1), '17:00');
});

test('Monday opens at 10:00 and a 1-hour service can start at 19:00 but not 19:30', () => {
  const slots = R.slotsFor('2026-12-14', DEFAULT_HOURS, 60);
  assert.equal(slots[0], '10:00');
  assert.equal(slots.at(-1), '19:00');
  assert.ok(!slots.includes('19:30'));
});

test('a closed day or a service longer than the day has no slots', () => {
  const closed = DEFAULT_HOURS.slice(); closed[1] = null;
  assert.deepEqual(R.slotsFor('2026-12-14', closed, 60), []);
  assert.deepEqual(R.slotsFor('2026-12-13', DEFAULT_HOURS, 8 * 60), []);
  assert.deepEqual(R.slotsFor('', DEFAULT_HOURS, 60), []);
});

test('busy stylists: a chosen stylist is blocked by their own booking; "any stylist" needs one free', () => {
  const busy = [{ staff_id: 1, start: '10:00', end: '11:00' }, { staff_id: 2, start: '10:30', end: '11:30' }];
  const slots = ['10:00', '10:30', '11:00', '11:30'];
  assert.deepEqual(R.freeSlots(slots, busy, 1, 60, [1, 2]), ['11:00', '11:30']);
  assert.deepEqual(R.freeSlots(slots, busy, null, 60, [1, 2]), ['11:00', '11:30']);
  assert.deepEqual(R.freeSlots(slots, busy, null, 60, [1, 2, 3]), slots);
  // นัดที่ยังไม่ระบุช่างกินช่างว่างไป 1 คน
  assert.deepEqual(R.freeSlots(['10:00'], [{ staff_id: null, start: '10:00', end: '11:00' }], null, 60, [1]), []);
});

test('the booking draft keeps the chosen table through storage', () => {
  const draft = { serviceIds: [3, 1], staffId: 2, date: '2026-12-14', time: '10:30', tableMode: 'manual', tableNumber: 'T03', note: 'ผมยาว' };
  assert.deepEqual(R.draftFromStorage(R.draftToStorage(draft)), draft);
});

test('a broken or old draft falls back safely', () => {
  assert.deepEqual(R.draftFromStorage('not json'), R.emptyDraft());
  assert.equal(R.emptyDraft().tableMode, 'auto');
  // ร่างรุ่นก่อน (service_ids/staff_id) ยังอ่านได้
  const old = R.draftFromStorage(JSON.stringify({ service_ids: [4], staff_id: null, date: '2026-12-14', time: '11:00', note: '' }));
  assert.deepEqual(old.serviceIds, [4]);
  assert.equal(old.tableMode, 'auto');
  assert.equal(old.tableNumber, null);
  // โหมดเลือกเองแต่ไม่มีโต๊ะ → กลับเป็นร้านเลือกให้
  assert.equal(R.draftFromStorage(JSON.stringify({ tableMode: 'manual', tableNumber: '' })).tableMode, 'auto');
});

test('reloading bookings keeps an open reschedule form of another appointment', () => {
  const now = Date.parse('2026-12-13T09:00:00+07:00');
  const rows = [
    { appointment_id: 1, status: 'PENDING', appointment_time: '2026-12-20T10:00:00+07:00' },   // ฟอร์มเปิดอยู่ → เก็บ
    { appointment_id: 2, status: 'CANCELLED', appointment_time: '2026-12-21T10:00:00+07:00' }, // เพิ่งยกเลิก → ไม่ต้องเก็บ
    { appointment_id: 3, status: 'CONFIRMED', appointment_time: '2026-12-22T10:00:00+07:00' }, // เพิ่งเลื่อนเสร็จ → ปิดฟอร์ม
    { appointment_id: 4, status: 'CONFIRMED', appointment_time: '2026-12-01T10:00:00+07:00' }, // เลยเวลาแล้ว
    { appointment_id: 5, status: 'PENDING', appointment_time: '2026-12-23T10:00:00+07:00' },   // ไม่ได้เปิดฟอร์ม
  ];
  const kept = R.keptReschedules(rows, ['1', '2', '3', '4', '9'], 3, now);
  assert.deepEqual([...kept], ['1']);
  assert.equal(R.keptReschedules(rows, [], null, now).size, 0);
});
