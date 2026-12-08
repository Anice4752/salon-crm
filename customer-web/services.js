(() => {
  const search = document.getElementById('service-search');
  const clear = document.getElementById('service-search-clear');
  const reset = document.getElementById('service-reset');
  const empty = document.getElementById('service-empty');
  const count = document.getElementById('service-result-count');
  const filters = [...document.querySelectorAll('[data-service-filter]')];
  const cards = [...document.querySelectorAll('[data-service-category]')];
  const buttons = [...document.querySelectorAll('[data-select-service]')];
  const list = document.getElementById('selection-list');
  const total = document.getElementById('selection-total');
  const duration = document.getElementById('selection-duration');
  // Display-only catalog; replace with verified service data when the backend is connected.
  const estimates = window.MY88_VERIFIED_CATALOG || {};
  const selectedCount = document.getElementById('selection-count');
  const selectedEmpty = document.getElementById('selection-empty');
  const clearSelection = document.getElementById('selection-clear');
  const book = document.getElementById('selection-book');
  const toggle = document.getElementById('selection-toggle');
  const panel = document.getElementById('selection-summary');
  const close = document.getElementById('selection-close');
  const badge = document.getElementById('selection-fab-count');
  const live = document.getElementById('selection-status');
  let expanded = false;
  function updatePanel() {
    panel.classList.toggle('is-open', expanded);
    panel.inert = !expanded;
    panel.setAttribute('aria-hidden', String(!expanded));
    toggle.setAttribute('aria-expanded', String(expanded));
  }
  if (!search || !count || !list) return;
  let category = 'all';
  const englishSearch = { cut: 'wash haircut cut hair', color: 'hair color colouring coloring dye', perm: 'volume perm curls', straight: 'hair straightening straight', scalp: 'scalp care treatment', treatment: 'hair nourishing treatment care', gel: 'gel polish nails manicure', 'nail-extension': 'nail extensions nails', spa: 'foot spa', 'hand-spa': 'hand spa', lash: 'lash lift eyelashes', brow: 'brow lift eyebrows', wax: 'wax waxing' };
  const catalog = new Map(cards.map(card => {
    const key = card.querySelector('[data-select-service]').dataset.selectService;
    return [key, { name: card.querySelector('h3').textContent }];
  }));
  const saved = window.MY88Data.selections.current() || [];
  const selected = new Set((Array.isArray(saved) ? saved : []).filter(key => catalog.has(key)));
  function updateFilters() {
    const query = search.value.trim().toLocaleLowerCase('th');
    let visible = 0;
    cards.forEach(card => {
      const serviceKey = card.querySelector('[data-select-service]').dataset.selectService;
      const searchText = (card.dataset.serviceSearch + ' ' + (englishSearch[serviceKey] || '')).toLocaleLowerCase('th');
      card.hidden = !(category === 'all' || card.dataset.serviceCategory === category) || !searchText.includes(query);
      if (!card.hidden) visible++;
    });
    filters.forEach(button => { const active = button.dataset.serviceFilter === category; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); });
    clear.hidden = !search.value;
    empty.hidden = visible > 0;
    count.textContent = 'พบบริการ ' + visible + ' รายการ';
  }
  function announce(key, added) {
    if (!live) return;
    const current = cards.find(card => card.querySelector('[data-select-service]').dataset.selectService === key);
    const name = current?.querySelector('h3')?.textContent || catalog.get(key)?.name || '';
    live.textContent = document.documentElement.lang === 'en'
      ? `${added ? 'Added' : 'Removed'} ${name}. ${selected.size} selected.`
      : `${added ? 'เพิ่ม' : 'นำออก'} ${name} · เลือกแล้ว ${selected.size} รายการ`;
  }
  function updateSelection() {
    list.replaceChildren();

    selected.forEach(key => {
      const item = catalog.get(key);
      const row = document.createElement('li');
      const text = document.createElement('span'); text.textContent = item.name;
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'ลบ'; remove.setAttribute('aria-label', 'ลบ ' + item.name); remove.addEventListener('click', () => { selected.delete(key); window.MY88ServiceMotion?.cancel(key); updateSelection(); announce(key, false); });
      row.append(text, remove); list.append(row);
    });
    buttons.forEach(button => { const active = selected.has(button.dataset.selectService); button.setAttribute('aria-pressed', String(active)); button.textContent = active ? '✓ เลือกแล้ว' : '+ เลือกบริการ'; });
    selectedCount.textContent = selected.size + ' รายการ';
    badge.textContent = selected.size;
    toggle.setAttribute('aria-label', (expanded ? 'ซ่อน' : 'ดู') + 'บริการที่เลือก ' + selected.size + ' รายการ');
    const items = [...selected].map(key => estimates[key]);
    const complete = items.length > 0 && items.every(item => item && Number.isFinite(item.price) && Number.isFinite(item.minutes));
    total.textContent = complete ? '฿' + items.reduce((sum, item) => sum + item.price, 0).toLocaleString('th-TH') : (items.length ? 'สอบถามร้าน' : '—');
    duration.textContent = complete ? items.reduce((sum, item) => sum + item.minutes, 0) + ' นาที' : (items.length ? 'สอบถามร้าน' : '—');
    selectedEmpty.hidden = selected.size > 0;
    clearSelection.hidden = selected.size === 0;
    book.disabled = selected.size === 0;
    window.MY88Data.selections.saveCurrent([...selected]);
  }
  filters.forEach(button => button.addEventListener('click', () => { category = button.dataset.serviceFilter; updateFilters(); }));
  search.addEventListener('input', updateFilters);
  clear.addEventListener('click', () => { search.value = ''; updateFilters(); search.focus(); });
  reset.addEventListener('click', () => { category = 'all'; search.value = ''; updateFilters(); search.focus(); });
  buttons.forEach(button => button.addEventListener('click', () => {
    const key = button.dataset.selectService;
    const adding = !selected.has(key);
    if (adding) selected.add(key); else selected.delete(key);
    updateSelection();
    announce(key, adding);
    if (adding) window.MY88ServiceMotion?.fly(button, toggle, key);
    else window.MY88ServiceMotion?.cancel(key);
  }));
  toggle.addEventListener('click', () => { expanded = !expanded; updatePanel(); updateSelection(); });
  close.addEventListener('click', () => { expanded = false; updatePanel(); updateSelection(); toggle.focus(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && expanded) { expanded = false; updatePanel(); updateSelection(); toggle.focus(); } });
  clearSelection.addEventListener('click', () => {
    selected.forEach(key => window.MY88ServiceMotion?.cancel(key));
    selected.clear(); updateSelection();
    if (live) live.textContent = document.documentElement.lang === 'en' ? 'Selection cleared.' : 'ล้างรายการบริการแล้ว';
  });
  book.addEventListener('click', () => { if (!selected.size) return; const params = new URLSearchParams(); selected.forEach(key => params.append('service', key)); if (new URLSearchParams(location.search).get('bookingEdit') === '1') params.set('edit','1'); location.href = 'booking.html?' + params.toString(); });
  const initialParams = new URLSearchParams(location.search);
  const initialQuery = initialParams.get('search');
  const initialCategory = initialParams.get('category');
  if (filters.some(button => button.dataset.serviceFilter === initialCategory)) category = initialCategory;
  if (initialQuery) search.value = initialQuery;
  if (initialQuery || initialCategory) updateFilters();
  updateSelection();
})();
