/* ค้นหา/จัดกลุ่มบริการในช่อง "เลือกบริการ" ของหน้าจอง
 * groupServices(services, categories, query) => [{ key, name, services }]
 *  - เรียงตามลำดับหมวดใน categories, บริการไม่มีหมวด/หมวดไม่รู้จัก => "อื่น ๆ" ท้ายสุด, ไม่คืนกลุ่มว่าง
 *  - query ค้นจากชื่อบริการ + ชื่อหมวด (ตัดช่องว่างหน้า-หลัง, ไม่สนตัวพิมพ์)
 */
(() => {
  const OTHER = { key: 'other', name: 'อื่น ๆ' };
  const norm = (s) => String(s || '').toLocaleLowerCase('th');
  // "ทำสีผม" ต้องเจอ "ทำสีแฟชั่น": เทียบแบบไม่นับคำว่า "ผม" และช่องว่างด้วย
  const loose = (s) => norm(s).replace(/ผม|\s+/g, '');
  function matches(text, query) {
    const q = norm(String(query || '').trim());
    return norm(text).includes(q) || (loose(q) !== '' && loose(text).includes(loose(q)));
  }
  function groupServices(services, categories, query) {
    const groups = new Map((categories || []).map((c) => [String(c.category_id), { key: String(c.category_id), name: c.category_name, services: [] }]));
    const other = { ...OTHER, services: [] };
    (services || []).forEach((s) => {
      const g = groups.get(String(s.category_id)) || other;
      if (!matches(`${s.service_name} ${g === other ? '' : g.name}`, query)) return;
      g.services.push(s);
    });
    return [...groups.values(), other].filter((g) => g.services.length);
  }
  window.SalonBookingSearch = Object.freeze({ groupServices, matches });
})();
