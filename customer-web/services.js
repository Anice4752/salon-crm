/* เมนูบริการ — บริการ/หมวด/บริการแนะนำจากระบบร้าน (GET /api/public/catalog)
 * เลือกได้หลายบริการ (เก็บใน sessionStorage) แล้วไปจอง => booking.html?service=<ids คั่น ,>
 */
(() => {
  const C = window.SalonCatalog;
  const $ = (id) => document.getElementById(id);
  const search = $('service-search'), clear = $('service-search-clear'), reset = $('service-reset'), empty = $('service-empty'), count = $('service-result-count');
  const filterBox = document.querySelector('.service-category-filters'), grid = $('service-catalog-grid'), recommend = $('recommend-grid');
  const list = $('selection-list'), total = $('selection-total'), duration = $('selection-duration');
  const selectedCount = $('selection-count'), selectedEmpty = $('selection-empty'), clearSelection = $('selection-clear'), book = $('selection-book');
  const toggle = $('selection-toggle'), panel = $('selection-summary'), close = $('selection-close'), badge = $('selection-fab-count'), live = $('selection-status');
  if (!search || !grid) return;
  const KEY = 'salon.services.selection';

  const services = new Map(); // id => service
  let categories = new Map(); // category_id => name
  let category = 'all';
  let expanded = false;
  let selected = new Set();
  try { selected = new Set((JSON.parse(sessionStorage.getItem(KEY) || '[]') || []).map(Number)); } catch (_) { selected = new Set(); }

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  /** ไอคอนจาก assets/ui-icons.svg */
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'ui-icon'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    const use = document.createElementNS(ns, 'use'); use.setAttribute('href', 'assets/ui-icons.svg#' + name); svg.append(use);
    return svg;
  }
  // รูปประกอบ: ภาพบริการจากแผ่นรวมภาพของดีไซน์ เลือกตามชื่อบริการ/หมวด (service-photo.js) — ภาพประกอบ ไม่ใช่ผลงานจริง
  function photo(s) { const p = el('span', 'service-photo service-photo-' + window.MY88ServicePhoto.photoFor(s.service_name, categories.get(s.category_id))); p.setAttribute('role', 'img'); p.setAttribute('aria-label', 'ภาพประกอบบริการ ' + s.service_name); return p; }
  function setSelectLabel(b, on) { b.replaceChildren(icon(on ? 'check' : 'plus'), on ? ' เลือกแล้ว' : ' เลือกบริการ'); }
  function selectButton(s, cls) {
    const b = el('button', cls); b.type = 'button'; setSelectLabel(b, false);
    b.dataset.selectService = String(s.service_id);
    b.setAttribute('aria-label', 'เลือกบริการ' + s.service_name); b.setAttribute('aria-pressed', 'false');
    return b;
  }
  const priceText = (s) => `${C.baht(s.price)} · ${C.minutes(s.duration_minutes)}`;

  function catalogCard(s) {
    const card = el('article', 'service-catalog-card');
    card.dataset.serviceCategory = String(s.category_id);
    card.dataset.serviceSearch = `${s.service_name} ${categories.get(s.category_id) || ''}`;
    const top = el('div', 'catalog-card-top');
    const badge = el('span', 'catalog-icon'); badge.setAttribute('aria-hidden', 'true'); badge.append(icon('scissors'));
    top.append(badge, el('span', 'catalog-category', categories.get(s.category_id) || ''));
    const bottom = el('div', 'catalog-card-bottom'), info = el('div');
    info.append(el('small', null, 'ราคาและระยะเวลา'), el('strong', null, priceText(s)));
    bottom.append(info, selectButton(s, 'service-card-link'));
    card.append(photo(s), top, el('h3', null, s.service_name), bottom);
    return card;
  }
  function recommendCard(s) {
    const card = el('article', 'recommend-service');
    const badge = el('span', 'recommend-icon'); badge.setAttribute('aria-hidden', 'true'); badge.append(icon('sparkle'));
    const bottom = el('div');
    bottom.append(el('strong', null, priceText(s)), selectButton(s, 'recommend-select'));
    card.append(photo(s), badge, el('span', 'recommend-label', categories.get(s.category_id) || ''), el('h3', null, s.service_name), bottom);
    return card;
  }

  function updateFilters() {
    const query = search.value.trim().toLocaleLowerCase('th');
    let visible = 0;
    grid.querySelectorAll('[data-service-category]').forEach((card) => {
      card.hidden = !(category === 'all' || card.dataset.serviceCategory === category) || !card.dataset.serviceSearch.toLocaleLowerCase('th').includes(query);
      if (!card.hidden) visible++;
    });
    filterBox.querySelectorAll('[data-service-filter]').forEach((b) => { const on = b.dataset.serviceFilter === category; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
    clear.hidden = !search.value;
    empty.hidden = visible > 0 || !services.size;
    count.textContent = 'พบบริการ ' + visible + ' รายการ';
  }
  function updatePanel() {
    panel.classList.toggle('is-open', expanded);
    panel.inert = !expanded;
    panel.setAttribute('aria-hidden', String(!expanded));
    toggle.setAttribute('aria-expanded', String(expanded));
  }
  function announce(id, added) {
    if (!live) return;
    const name = services.get(id)?.service_name || '';
    live.textContent = document.documentElement.lang === 'en'
      ? `${added ? 'Added' : 'Removed'} ${name}. ${selected.size} selected.`
      : `${added ? 'เพิ่ม' : 'นำออก'} ${name} · เลือกแล้ว ${selected.size} รายการ`;
  }
  function updateSelection() {
    selected = new Set([...selected].filter((id) => !services.size || services.has(id)));
    list.replaceChildren();
    selected.forEach((id) => {
      const s = services.get(id); if (!s) return;
      const row = el('li'), remove = el('button', null, 'ลบ'); remove.type = 'button';
      remove.setAttribute('aria-label', 'ลบ ' + s.service_name);
      remove.addEventListener('click', () => { selected.delete(id); window.MY88ServiceMotion?.cancel(String(id)); updateSelection(); announce(id, false); });
      row.append(el('span', null, s.service_name), remove); list.append(row);
    });
    document.querySelectorAll('[data-select-service]').forEach((b) => { const on = selected.has(Number(b.dataset.selectService)); b.setAttribute('aria-pressed', String(on)); setSelectLabel(b, on); });
    selectedCount.textContent = selected.size + ' รายการ';
    badge.textContent = selected.size;
    toggle.setAttribute('aria-label', (expanded ? 'ซ่อน' : 'ดู') + 'บริการที่เลือก ' + selected.size + ' รายการ');
    const items = [...selected].map((id) => services.get(id)).filter(Boolean);
    total.textContent = items.length ? C.baht(items.reduce((sum, s) => sum + Number(s.price || 0), 0)) : '—';
    duration.textContent = items.length ? C.minutes(items.reduce((sum, s) => sum + Number(s.duration_minutes || 0), 0)) : '—';
    selectedEmpty.hidden = selected.size > 0;
    clearSelection.hidden = selected.size === 0;
    book.disabled = selected.size === 0;
    try { sessionStorage.setItem(KEY, JSON.stringify([...selected])); } catch (_) { /* ignore */ }
  }

  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-select-service]'); if (!button) return;
    const id = Number(button.dataset.selectService), adding = !selected.has(id);
    if (adding) selected.add(id); else selected.delete(id);
    updateSelection(); announce(id, adding);
    if (adding) window.MY88ServiceMotion?.fly(button, toggle, String(id)); else window.MY88ServiceMotion?.cancel(String(id));
  });
  filterBox.addEventListener('click', (event) => { const b = event.target.closest('[data-service-filter]'); if (!b) return; category = b.dataset.serviceFilter; updateFilters(); });
  search.addEventListener('input', updateFilters);
  clear.addEventListener('click', () => { search.value = ''; updateFilters(); search.focus(); });
  reset.addEventListener('click', () => { category = 'all'; search.value = ''; updateFilters(); search.focus(); });
  toggle.addEventListener('click', () => { expanded = !expanded; updatePanel(); updateSelection(); });
  close.addEventListener('click', () => { expanded = false; updatePanel(); updateSelection(); toggle.focus(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && expanded) { expanded = false; updatePanel(); updateSelection(); toggle.focus(); } });
  clearSelection.addEventListener('click', () => {
    selected.forEach((id) => window.MY88ServiceMotion?.cancel(String(id)));
    selected.clear(); updateSelection();
    if (live) live.textContent = document.documentElement.lang === 'en' ? 'Selection cleared.' : 'ล้างรายการบริการแล้ว';
  });
  book.addEventListener('click', () => {
    if (!selected.size) return;
    const ids = [...selected];
    selected.clear(); updateSelection(); // ส่งต่อให้หน้าจองแล้ว
    location.href = 'booking.html?service=' + ids.join(',');
  });

  async function init() {
    grid.replaceChildren(el('p', 'catalog-loading', 'กำลังโหลดบริการ…'));
    recommend.replaceChildren();
    try {
      const cat = await C.load();
      categories = new Map(cat.service_categories.map((c) => [c.category_id, c.category_name]));
      services.clear(); cat.services.forEach((s) => services.set(s.service_id, s));
      filterBox.replaceChildren(
        Object.assign(el('button', 'active', 'ทั้งหมด'), { type: 'button' }),
        ...cat.service_categories.map((c) => Object.assign(el('button', null, c.category_name), { type: 'button' })),
      );
      const buttons = filterBox.querySelectorAll('button');
      buttons[0].dataset.serviceFilter = 'all';
      cat.service_categories.forEach((c, i) => { buttons[i + 1].dataset.serviceFilter = String(c.category_id); });
      recommend.replaceChildren(...cat.popular_service_ids.map((id) => services.get(id)).filter(Boolean).map(recommendCard));
      grid.replaceChildren(...cat.services.map(catalogCard));
      const params = new URLSearchParams(location.search);
      if ([...buttons].some((b) => b.dataset.serviceFilter === params.get('category'))) category = params.get('category');
      if (params.get('search')) search.value = params.get('search');
      updateFilters(); updateSelection();
    } catch (error) {
      count.textContent = '';
      C.renderLoadError(grid, init, error);
    }
  }
  updatePanel();
  init();
})();
