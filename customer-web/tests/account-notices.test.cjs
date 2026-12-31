// ข้อความแจ้งเตือนจากร้าน, วันคงเหลือของแพ็กเกจ, จำนวนครั้งที่มาร้าน — รัน: node --test customer-web/tests/account-notices.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../account-notices.js');

test('confirmed: says so, with when, what and who', () => {
  const t = N.noticeText({ kind: 'BOOKING_CONFIRMED', data: { time: '2027-01-02 13:30', services: ['ตัดผม', 'สระ'], staff_name: 'แนน' } });
  assert.equal(t.title, 'ร้านยืนยันนัดของคุณแล้ว');
  assert.deepEqual(t.lines, ['2 ม.ค. 2570 เวลา 13:30 น.', 'ตัดผม · สระ', 'ช่าง: แนน']);
});
test('changed: the old time and stylist are shown next to the new ones', () => {
  const t = N.noticeText({ kind: 'BOOKING_CHANGED', data: { time: '2027-01-02 13:30', old_time: '2027-01-01 10:00', services: ['ตัดผม'], staff_name: null, old_staff_name: 'แนน' } });
  assert.equal(t.lines[0], '1 ม.ค. 2570 เวลา 10:00 น. เปลี่ยนเป็น 2 ม.ค. 2570 เวลา 13:30 น.');
  assert.equal(t.lines[2], 'ช่าง: แนน เปลี่ยนเป็น ไม่ระบุช่าง');
});
test('days left of a package: only the last 30 days, today counts as the last day', () => {
  const now = new Date('2026-12-31T20:00:00+07:00');
  assert.equal(N.expiryText('2027-01-10T23:59:59+07:00', now), 'เหลืออีก 10 วัน');
  assert.equal(N.expiryText('2026-12-31T23:59:59+07:00', now), 'หมดอายุวันนี้');
  assert.equal(N.expiryText('2027-06-01T00:00:00+07:00', now), '');
  assert.equal(N.expiryText('2026-12-01T00:00:00+07:00', now), '');
});
test('visits: several services in one visit count once', () => {
  assert.equal(N.visitCount([{ history_id: 1, session_id: 9 }, { history_id: 2, session_id: 9 }, { history_id: 3, session_id: 10 }, { history_id: 4, session_id: null }]), 3);
});
test('a history row is called by its service, not the internal formula name', () => {
  assert.equal(N.serviceName({ service_name: 'ทำสีผม', preset_name: 'Preset A' }), 'ทำสีผม');
  assert.equal(N.serviceName({ service_name: null, preset_name: 'Preset A' }), 'บริการทำผม');
});
