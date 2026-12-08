/* รูปประกอบบริการ (service-photo-1..13 ในแผ่นรวมภาพของดีไซน์) เลือกจากชื่อบริการก่อน แล้วค่อยดูชื่อหมวด
 * photoFor(serviceName, categoryName) => 1..13 (ไม่รู้จัก = 1 ภาพร้านทั่วไป)
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MY88ServicePhoto = api;
})(typeof window !== 'undefined' ? window : globalThis, () => {
  // ลำดับสำคัญ: คำที่เจาะจงกว่าต้องมาก่อน (ต่อเล็บ ก่อน เล็บ, ทรีตเมนต์ ก่อน ยืด, เจล ก่อน สี)
  const RULES = [
    [/ต่อเล็บ/, 8], [/เล็บ|เจล/, 7], [/เท้า/, 9], [/มือ/, 10], [/ขนตา/, 11], [/คิ้ว/, 12],
    [/แว็กซ์|แวกซ์|wax/i, 13], [/หนังศีรษะ/, 5], [/ทรีต|บำรุง/, 6], [/ยืด/, 4], [/ดัด/, 3], [/สี/, 2], [/ตัด|สระ/, 1],
  ];
  const match = (text) => { const hit = RULES.find(([re]) => re.test(String(text || ''))); return hit ? hit[1] : 0; };
  const photoFor = (name, category) => match(name) || match(category) || 1;
  return Object.freeze({ photoFor });
});
