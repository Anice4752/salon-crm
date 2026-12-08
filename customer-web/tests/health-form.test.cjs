// คำถามข้อมูลสุขภาพ (ฟอร์มสมัคร + แก้ในหน้าบัญชี): แสดงคำตอบ และรวม/แยกรายละเอียดผลิตภัณฑ์ที่เก็บเป็นข้อความเดียว
// รัน: node --test customer-web/tests/health-form.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../health-form.js');

test('answer rows show only what the customer answered, in Thai', () => {
  assert.deepEqual(H.answerRows(null), []);
  assert.deepEqual(H.answerRows({ chemical_allergy: 'no' }), [['แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี)', 'ไม่เคย']]);
  const rows = H.answerRows({ chemical_allergy: 'yes', chemical_details: 'แอมโมเนีย คันหนังศีรษะ', product_allergy: 'no', service_allergies: ['ต่อขนตา', 'แว็กซ์ขน'], conditions: ' ไมเกรน ' });
  assert.deepEqual(rows, [
    ['แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี)', 'เคย: แอมโมเนีย คันหนังศีรษะ'],
    ['แพ้ผลิตภัณฑ์', 'ไม่เคย'],
    ['แพ้จากบริการ', 'ต่อขนตา, แว็กซ์ขน'],
    ['โรคประจำตัว/ข้อควรระวัง', 'ไมเกรน'],
  ]);
  assert.deepEqual(H.answerRows({ chemical_allergy: 'yes' }), [['แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี)', 'เคย']]);
});

test('product details (name, brand, model, reaction) round-trip through one text field', () => {
  const parts = { name: 'แชมพู', brand: 'ยี่ห้อ A', model: 'สูตรเย็น', reaction: 'ผื่นแดง' };
  const text = H.productDetails(parts);
  assert.equal(text, 'ผลิตภัณฑ์: แชมพู · ยี่ห้อ: ยี่ห้อ A · รุ่น: สูตรเย็น · อาการ: ผื่นแดง');
  assert.deepEqual(H.splitProductDetails(text), parts);
  assert.equal(H.productDetails({ name: ' ', brand: '', model: '', reaction: '' }), null);
  assert.equal(H.productDetails({ name: '', brand: '', model: '', reaction: 'คัน' }), 'อาการ: คัน');
  // ข้อความเดิมที่ไม่ได้มาจากฟอร์มนี้ → ใส่ไว้ที่อาการ ไม่หาย
  assert.deepEqual(H.splitProductDetails('แพ้แชมพูทุกยี่ห้อ'), { name: '', brand: '', model: '', reaction: 'แพ้แชมพูทุกยี่ห้อ' });
  assert.deepEqual(H.splitProductDetails(null), { name: '', brand: '', model: '', reaction: '' });
});
