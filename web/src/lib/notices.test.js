import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shopNoticeText } from './notices.js';

test('new booking: when, what and which stylist', () => {
  const t = shopNoticeText({ kind: 'BOOKING_NEW', customer_name: 'คุณแก้ว', data: { time: '2027-01-02 13:30', services: ['ตัดผม', 'สระ'], staff_name: 'แนน' } });
  assert.equal(t.title, 'จองใหม่: คุณแก้ว');
  assert.match(t.detail, /13:30/); assert.match(t.detail, /ตัดผม, สระ/); assert.match(t.detail, /ช่าง แนน/);
});
test('moved: old and new time and stylist are both shown', () => {
  const t = shopNoticeText({ kind: 'BOOKING_MOVED', customer_name: 'คุณแก้ว', data: { time: '2027-01-02 13:30', old_time: '2027-01-01 10:00', services: [], staff_name: null, old_staff_name: 'แนน' } });
  assert.equal(t.title, 'ลูกค้าเลื่อนนัด: คุณแก้ว');
  assert.match(t.detail, /10:00.*→.*13:30/); assert.match(t.detail, /แนน → ไม่ระบุช่าง/);
});
test('the day to open in the queue', () => assert.equal(shopNoticeText({ kind: 'BOOKING_CANCELLED', customer_name: 'ก', data: { time: '2027-01-02 13:30', services: [] } }).day, '2027-01-02'));
