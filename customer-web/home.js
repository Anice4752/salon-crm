/* หน้าแรก — การ์ดบริการรายหมวด (ราคาเริ่มต้นจริง) และทีมช่างจากระบบร้าน */
(() => {
  /** หมวดที่มีบริการ ตามลำดับของระบบ พร้อมราคาต่ำสุดในหมวด */
  function categorySummaries(cat) {
    return cat.service_categories.map((c) => {
      const prices = cat.services.filter((s) => s.category_id === c.category_id).map((s) => Number(s.price)).filter(Number.isFinite);
      return prices.length ? { id: c.category_id, name: c.category_name, minPrice: Math.min(...prices) } : null;
    }).filter(Boolean);
  }
  const money = (n) => '฿' + Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 });
  /** รายละเอียดโปรโมชัน: ลดเท่าไร ขั้นต่ำ (ถ้ามี) และวันสุดท้าย */
  const promotionLines = (p) => [
    'ลด ' + (p.discount_type === 'PERCENT' ? Number(p.discount_value) + '%' : money(p.discount_value)),
    Number(p.min_spend) > 0 ? 'เมื่อใช้บริการครบ ' + money(p.min_spend) : null,
    'ถึง ' + new Date(p.end_date + 'T12:00:00Z').toLocaleDateString('th-TH', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }),
  ].filter(Boolean);
  window.MY88Home = Object.freeze({ categorySummaries, promotionLines });

  const serviceGrid = document.getElementById('home-service-grid'), teamGrid = document.getElementById('team-grid');
  if (!serviceGrid || !teamGrid) return;
  const C = window.SalonCatalog;
  const ICONS = ['scissors', 'sparkle', 'flower', 'circle', 'diamond', 'heart'];
  const PHOTOS = [1, 7, 9, 13];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const svgNS = 'http://www.w3.org/2000/svg';
  /** ไอคอนจาก assets/ui-icons.svg */
  function icon(name) {
    const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('class', 'ui-icon'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    const use = document.createElementNS(svgNS, 'use'); use.setAttribute('href', 'assets/ui-icons.svg#' + name); svg.append(use);
    return svg;
  }
  const graphemes = (s) => (window.Intl?.Segmenter ? [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment) : [...s]);
  /** ตัวอักษรในวงกลม: ตัด "ช่าง"/"คุณ" และวงเล็บท้ายชื่อ; สระหน้า (เ แ โ ใ ไ) ไปกับพยัญชนะตัวถัดไป */
  function initial(name) {
    const core = String(name).replace(/\(.*?\)/g, '').trim().replace(/^(ช่าง|คุณ)\s*/, '') || String(name);
    const g = graphemes(core);
    return /^[เแโใไ]$/.test(g[0] || '') ? (g[0] + (g[1] || '')) : (g[0] || '?');
  }
  const fromText = (price) => (document.documentElement.lang === 'en' ? 'From ' : 'เริ่มต้น ') + C.baht(price);

  function categoryCard(c, i) {
    const a = el('a'); a.href = 'services.html?category=' + c.id + '#services';
    const photo = el('span', 'service-photo service-photo-' + PHOTOS[i % PHOTOS.length]);
    const img = el('img'); img.src = 'assets/service-photo-sheet.png'; img.alt = 'ภาพประกอบบริการ ' + c.name; img.loading = 'lazy'; photo.append(img);
    const badge = el('span', 'home-service-icon'); badge.setAttribute('aria-hidden', 'true'); badge.append(icon(ICONS[i % ICONS.length]));
    const price = el('span', 'home-price', fromText(c.minPrice)); price.dataset.minPrice = String(c.minPrice);
    const arrow = el('span', 'home-service-arrow'); arrow.setAttribute('aria-hidden', 'true'); arrow.append(icon('arrow-up-right'));
    a.append(photo, badge, el('strong', null, c.name), price, arrow);
    return a;
  }
  function teamCard(st) {
    const card = el('article', 'team-card');
    const image = el('div', 'team-profile-image');
    const circle = el('span', 'team-initial', initial(st.staff_name)); circle.setAttribute('aria-hidden', 'true');
    image.append(circle);
    const body = el('div', 'team-card-body'), info = el('div');
    info.append(el('h3', null, st.staff_name));
    const book = el('a', null, 'จองกับช่าง '); book.href = 'booking.html?stylist=' + st.staff_id; book.append(icon('arrow-right'));
    body.append(info, book);
    card.append(image, body);
    return card;
  }

  function renderPromotions(list) {
    const section = document.getElementById('home-promotions'); if (!section) return;
    section.hidden = !list?.length;
    document.getElementById('home-promotion-list').replaceChildren(...(list || []).map((p) => {
      const card = el('li', 'home-promotion'), [off, ...rest] = promotionLines(p);
      card.append(el('strong', null, p.promo_name), el('span', 'home-promotion-off', off), ...rest.map((t) => el('span', null, t)));
      return card;
    }));
  }

  async function init() {
    serviceGrid.replaceChildren(el('p', 'catalog-loading', 'กำลังโหลดบริการ…'));
    teamGrid.replaceChildren(el('p', 'catalog-loading', 'กำลังโหลดทีมช่าง…'));
    try {
      const cat = await C.load();
      serviceGrid.replaceChildren(...categorySummaries(cat).map(categoryCard));
      teamGrid.replaceChildren(...cat.stylists.map(teamCard));
      renderPromotions(cat.promotions);
    } catch (error) {
      C.renderLoadError(serviceGrid, init, error);
      teamGrid.replaceChildren();
    }
  }
  document.addEventListener('my88-languagechange', () => serviceGrid.querySelectorAll('.home-price').forEach((p) => { p.textContent = fromText(Number(p.dataset.minPrice)); }));
  init();
})();
