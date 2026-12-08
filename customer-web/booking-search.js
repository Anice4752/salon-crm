/* ค้นหา/จัดกลุ่มบริการในช่อง "เลือกบริการ" ของหน้าจอง
 * groupServices(services, categories, query) => [{ key, name, services }]
 *  - เรียงตามลำดับหมวดใน categories, บริการไม่มีหมวด/หมวดไม่รู้จัก => "อื่น ๆ" ท้ายสุด, ไม่คืนกลุ่มว่าง
 *  - query ค้นจากชื่อบริการ + ชื่อหมวด (ตัดช่องว่างหน้า-หลัง, ไม่สนตัวพิมพ์)
 */
(() => {
  const OTHER = { key: 'other', name: 'อื่น ๆ' };
  const norm = (s) => String(s || '').toLocaleLowerCase('th');
  function groupServices(services, categories, query) {
    const q = norm(String(query || '').trim());
    const groups = new Map((categories || []).map((c) => [String(c.category_id), { key: String(c.category_id), name: c.category_name, services: [] }]));
    const other = { ...OTHER, services: [] };
    (services || []).forEach((s) => {
      const g = groups.get(String(s.category_id)) || other;
      if (q && !norm(`${s.service_name} ${g === other ? '' : g.name}`).includes(q)) return;
      g.services.push(s);
    });
    return [...groups.values(), other].filter((g) => g.services.length);
  }
  window.SalonBookingSearch = Object.freeze({ groupServices });
})();
