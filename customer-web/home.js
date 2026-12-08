/* หน้าแรก — บริการยอดนิยมและทีมช่างจากระบบร้าน */
(() => {
  const C = window.SalonCatalog;
  const serviceGrid = document.getElementById('home-service-grid'), teamGrid = document.getElementById('team-grid');
  if (!serviceGrid || !teamGrid) return;
  const SLOTS = 4; // จำนวนช่องบริการเดิมของดีไซน์
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const graphemes = (s) => (window.Intl?.Segmenter ? [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment) : [...s]);

  /** ตัวอักษรในวงกลม: ตัด "ช่าง"/"คุณ" และวงเล็บท้ายชื่อ; สระหน้า (เ แ โ ใ ไ) ไปกับพยัญชนะตัวถัดไป */
  function initial(name) {
    const core = String(name).replace(/\(.*?\)/g, '').trim().replace(/^(ช่าง|คุณ)\s*/, '') || String(name);
    const g = graphemes(core);
    return /^[เแโใไ]$/.test(g[0] || '') ? (g[0] + (g[1] || '')) : (g[0] || '?');
  }

  function serviceCard(s, categoryName) {
    const a = el('a'); a.href = 'services.html#services';
    const photo = el('span', 'service-photo real-photo'); photo.setAttribute('role', 'img'); photo.setAttribute('aria-label', 'ภาพประกอบบริการ ' + s.service_name);
    const icon = el('span', 'home-service-icon', '✂'); icon.setAttribute('aria-hidden', 'true');
    const arrow = el('span', 'home-service-arrow', '↗'); arrow.setAttribute('aria-hidden', 'true');
    a.append(photo, icon, el('strong', null, s.service_name), el('small', null, `${categoryName ? categoryName + ' · ' : ''}เริ่มต้น ${C.baht(s.price)}`), arrow);
    return a;
  }
  function teamCard(st) {
    const card = el('article', 'team-card');
    const image = el('div', 'team-profile-image');
    const circle = el('span', 'team-initial', initial(st.staff_name)); circle.setAttribute('aria-hidden', 'true');
    image.append(circle);
    const body = el('div', 'team-card-body'), info = el('div');
    info.append(el('h3', null, st.staff_name));
    const book = el('a', null, 'จองกับช่าง →'); book.href = 'booking.html?stylist=' + st.staff_id;
    body.append(info, book);
    card.append(image, body);
    return card;
  }

  async function init() {
    serviceGrid.replaceChildren(el('p', 'catalog-loading', 'กำลังโหลดบริการ…'));
    teamGrid.replaceChildren(el('p', 'catalog-loading', 'กำลังโหลดทีมช่าง…'));
    try {
      const cat = await C.load();
      const byId = new Map(cat.services.map((s) => [s.service_id, s]));
      const categories = new Map(cat.service_categories.map((c) => [c.category_id, c.category_name]));
      // บริการยอดนิยม แล้วเติมด้วยบริการอื่นจนครบจำนวนช่องเดิม
      const ids = [...new Set([...cat.popular_service_ids, ...cat.services.map((s) => s.service_id)])].filter((id) => byId.has(id)).slice(0, SLOTS);
      serviceGrid.replaceChildren(...ids.map((id) => serviceCard(byId.get(id), categories.get(byId.get(id).category_id))));
      teamGrid.replaceChildren(...cat.stylists.map(teamCard));
    } catch (error) {
      C.renderLoadError(serviceGrid, init, error);
      teamGrid.replaceChildren();
    }
  }
  init();
})();
