/* หน้าจองคิว — บริการ/ช่าง/เวลาเปิดร้าน/โต๊ะจากระบบจริง แล้วส่งต่อไปหน้าสรุปผ่าน sessionStorage['salon.booking.draft']
 * ร่างการจอง (booking-rules.js): { serviceIds, staffId, date, time, tableMode: 'auto'|'manual', tableNumber, note }
 * ต้องล็อกอินก่อน (หน้าล็อกอินพากลับมาหน้านี้ ร่างใน sessionStorage ยังอยู่)
 */
(() => {
  if (!window.SalonApi.requireLogin()) return;
  const C = window.SalonCatalog, R = window.MY88BookingRules;
  const DRAFT_KEY = 'salon.booking.draft';
  const $ = (id) => document.getElementById(id);
  const form = $('booking-form'), grid = $('booking-service-grid'), stylist = $('stylist');
  const date = $('date'), timeInput = $('time'), note = $('booking-note');
  const panel = document.querySelector('.booking-service-options');
  const params = new URLSearchParams(location.search);

  let draft = R.emptyDraft();
  try { draft = R.draftFromStorage(sessionStorage.getItem(DRAFT_KEY) || ''); } catch (_) { /* ใช้ร่างว่าง */ }
  const services = new Map(); // service_id => service
  let selectedOrder = [];
  let hours = [];
  let maxDate = ''; // วันไกลสุดที่ร้านรับจอง (จาก server) กันเลือกปี พ.ศ./ปีผิด
  let stylistIds = [];
  let busy = { date: '', list: [] }; // ช่วงที่ช่างไม่ว่างของวันที่เลือก (GET /api/public/availability)
  let ready = false;
  let restoreTime = draft.time; // เวลาจากร่างเดิม ใส่คืนให้ครั้งเดียวตอนเปิดหน้า

  // ---- ผู้จอง: ข้อมูลจากบัญชี ----
  const memberName = $('booking-member-name'), memberContact = $('booking-member-contact'), avatar = $('booking-member-avatar');
  function showMember(name, contact) {
    memberName.textContent = name || '';
    memberContact.textContent = contact || '';
    const [first, ...rest] = String(name || '').trim().split(/\s+/);
    avatar.textContent = window.getUserInitials ? window.getUserInitials({ firstName: first, lastName: rest.join(' ') }) : '';
  }
  showMember(window.SalonApi.currentUser()?.name, '');
  window.SalonApi.api('/me').then((me) => showMember(me.customer_name, [me.phone, me.email].filter(Boolean).join(' · '))).catch(() => { /* ชื่อจาก token ยังแสดงอยู่ */ });

  // ---- เวลา: ตามเวลาประเทศไทย + เวลาเปิดของแต่ละวัน + บริการต้องเสร็จก่อนร้านปิด ----
  function thailandNow() {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const v = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return { date: `${v.year}-${v.month}-${v.day}`, time: `${v.hour}:${v.minute}` };
  }
  function selectedMinutes() {
    const total = selectedOrder.reduce((sum, id) => sum + Number(services.get(id)?.duration_minutes || 60), 0);
    return total || 60;
  }
  function renderTimes() {
    const keep = timeInput.value || restoreTime;
    const now = thailandNow();
    date.min = now.date;
    date.max = maxDate;
    const tooFar = Boolean(maxDate && date.value > maxDate) || date.value.length > 10;
    const day = date.value && date.value >= now.date && !tooFar ? date.value : '';
    const minutes = selectedMinutes();
    const slots = R.slotsFor(day, hours, minutes);
    const staff = stylist.value ? Number(stylist.value) : null;
    const free = new Set(busy.date === day ? R.freeSlots(slots, busy.list, staff, minutes, stylistIds) : slots);
    timeInput.replaceChildren(new Option(day ? (slots.length ? 'เลือกเวลา' : 'ไม่มีเวลาที่ว่างพอสำหรับบริการนี้') : 'เลือกวันก่อน', ''));
    slots.forEach((hhmm) => {
      const past = day === now.date && hhmm <= now.time;
      const o = new Option(free.has(hhmm) ? hhmm : hhmm + ' (ไม่ว่าง)', hhmm);
      o.disabled = past || !free.has(hhmm);
      timeInput.append(o);
    });
    timeInput.value = [...timeInput.options].some((o) => o.value === keep && !o.disabled) ? keep : '';
    if (ready) restoreTime = '';
    date.setCustomValidity(tooFar ? 'วันที่ไกลเกินไป กรุณาตรวจปีอีกครั้ง (ใช้ปี ค.ศ.)' : date.value && date.value < now.date ? 'กรุณาเลือกวันที่ไม่ย้อนหลังตามเวลาประเทศไทย' : '');
  }
  async function loadBusy() {
    const day = date.value;
    if (!day || busy.date === day) return;
    try {
      const r = await window.SalonApi.api('/public/availability?date=' + encodeURIComponent(day), { auth: false });
      if (date.value !== day) return; // เปลี่ยนวันระหว่างโหลด
      busy = { date: day, list: r.busy || [] };
      refreshAll();
    } catch (_) { /* โหลดไม่ได้ => ยังเลือกได้ทุกเวลา server จะแจ้งถ้าไม่ว่าง */ }
  }

  // ---- โต๊ะ ----
  const picker = window.MY88TablePicker({ root: $('booking-seats'), initial: draft, onChange: () => { updatePreview(); saveDraft(); } });
  let tableKey = '';
  function refreshTables() {
    const key = [date.value, timeInput.value, selectedOrder.slice().sort((a, b) => a - b).join(',')].join('|');
    if (key === tableKey) return;
    tableKey = key;
    picker.refresh({ date: date.value, time: timeInput.value, serviceIds: selectedOrder });
  }

  // ---- การ์ดบริการ ----
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function card(s, categoryName) {
    const label = el('label', 'booking-service-card');
    const input = el('input'); input.type = 'checkbox'; input.name = 'service'; input.value = String(s.service_id);
    const content = el('span', 'service-card-content');
    const heading = el('span', 'service-card-heading');
    const mark = el('span', 'service-card-mark'); mark.setAttribute('aria-hidden', 'true');
    heading.append(el('strong', 'service-card-name', s.service_name), mark);
    const state = el('span', 'service-card-state'); state.setAttribute('aria-hidden', 'true');
    state.append(el('span', 'state-unselected', 'เพิ่มบริการ'), el('span', 'state-selected', 'เลือกแล้ว'));
    content.append(heading);
    if (categoryName) content.append(el('span', 'service-card-description', categoryName));
    content.append(el('span', 'service-card-meta', `${C.baht(s.price)} · ${C.minutes(s.duration_minutes)}`), state);
    label.append(input, content);
    return label;
  }
  const inputs = () => [...grid.querySelectorAll('input[name="service"]')];

  // ---- ค้นหา + หัวข้อหมวด (booking-search.js) — การ์ดที่ถูกซ่อนยังอยู่ในฟอร์ม จึงไม่เสียการเลือก ----
  const search = $('booking-service-search'), searchClear = $('booking-service-search-clear');
  const searchCount = $('booking-service-count'), searchEmpty = $('booking-service-empty');
  let catalogCategories = [];
  function renderServiceCards(list, categories) {
    const names = new Map(categories.map((c) => [c.category_id, c.category_name]));
    const nodes = [];
    window.SalonBookingSearch.groupServices(list, categories, '').forEach((g) => {
      const h = el('h4', 'booking-service-group', g.name); h.dataset.group = g.key; nodes.push(h);
      g.services.forEach((s) => { const c = card(s, names.get(s.category_id)); c.dataset.serviceId = String(s.service_id); nodes.push(c); });
    });
    grid.replaceChildren(...nodes);
  }
  function applySearch() {
    const q = search.value;
    searchClear.hidden = !q;
    if (!services.size) { searchCount.textContent = ''; searchEmpty.hidden = true; return; }
    const groups = window.SalonBookingSearch.groupServices([...services.values()], catalogCategories, q);
    const show = new Set(groups.flatMap((g) => g.services.map((s) => String(s.service_id))));
    const keys = new Set(groups.map((g) => g.key));
    grid.querySelectorAll('.booking-service-card').forEach((c) => { c.hidden = !show.has(c.dataset.serviceId); });
    grid.querySelectorAll('.booking-service-group').forEach((h) => { h.hidden = !keys.has(h.dataset.group); });
    searchCount.textContent = q.trim() ? `พบ ${show.size} รายการ` : `ทั้งหมด ${show.size} รายการ`;
    searchEmpty.hidden = show.size > 0;
    if (!show.size) {
      const link = el('a', null, 'ดูเมนูบริการ'); link.href = 'services.html?search=' + encodeURIComponent(q.trim());
      searchEmpty.replaceChildren(`ไม่พบบริการ "${q.trim()}" ลองคำอื่น หรือ `, link);
    }
  }
  search.addEventListener('input', applySearch);
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); }); // Enter ไม่ส่งฟอร์มจอง
  searchClear.addEventListener('click', () => { search.value = ''; applySearch(); search.focus(); });
  const selected = () => selectedOrder.map((id) => services.get(id)).filter(Boolean);

  function updatePreview() {
    const list = selected(), names = list.map((s) => s.service_name);
    $('booking-options-title').textContent = names.length ? 'เพิ่มหรือแก้ไขบริการ' : 'เลือกบริการ';
    $('booking-selection-count').textContent = 'เลือกแล้ว ' + names.length + ' รายการ';
    $('booking-selected-text').textContent = names.length ? names.join(' และ ') : 'ยังไม่ได้เลือกบริการ';
    const live = $('booking-live-service');
    live.replaceChildren(...(names.length ? names : ['ยังไม่ได้เลือกบริการ']).map((n) => el('li', null, n)));
    if (names.length) $('booking-service-error').hidden = true;
    $('booking-live-stylist').textContent = 'ช่าง: ' + (stylist.selectedOptions[0]?.textContent || 'ไม่ระบุช่าง');
    const price = list.reduce((s, x) => s + Number(x.price || 0), 0), mins = list.reduce((s, x) => s + Number(x.duration_minutes || 0), 0);
    $('booking-live-estimate').textContent = names.length ? C.baht(price) : '—';
    $('booking-live-duration').textContent = names.length ? C.minutes(mins) : '—';
    $('duration-hint').textContent = names.length ? `ใช้เวลาประมาณ ${C.minutes(mins)} — เลือกได้เฉพาะเวลาที่บริการเสร็จก่อนร้านปิด` : '';
    const box = $('booking-selection-list');
    box.replaceChildren();
    if (!names.length) box.append(el('p', 'booking-selection-empty', 'ยังไม่ได้เลือกบริการ'));
    list.forEach((s, i) => {
      const row = el('div', 'booking-selection-row'), detail = el('span', 'booking-selection-detail');
      detail.append(el('small', null, i === 0 ? 'บริการหลัก' : 'บริการเพิ่มเติม'), el('strong', null, s.service_name));
      const remove = el('button', 'booking-selection-remove', 'นำออก'); remove.type = 'button';
      remove.setAttribute('aria-label', 'นำ ' + s.service_name + ' ออกจากรายการ');
      remove.addEventListener('click', () => { grid.querySelector(`input[value="${s.service_id}"]`)?.click(); panel.querySelector('summary').focus(); });
      row.append(detail, remove); box.append(row);
    });
    const lang = document.documentElement.lang === 'en' ? 'en-GB' : 'th-TH';
    $('booking-live-date').textContent = 'วันและเวลา: '
      + (date.value ? new Date(date.value + 'T12:00:00').toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }) : 'ยังไม่ได้เลือกวัน')
      + (timeInput.value ? ' เวลา ' + timeInput.value + ' น.' : ' ยังไม่ได้เลือกเวลา');
    const t = picker.selection();
    $('booking-live-seat').textContent = 'โต๊ะรับบริการ: ' + (t.tableMode === 'manual' ? t.label : 'ร้านจัดโต๊ะให้');
  }

  function currentDraft() {
    const t = picker.selection();
    return {
      serviceIds: selectedOrder.slice(), staffId: stylist.value ? Number(stylist.value) : null,
      date: date.value, time: timeInput.value, tableMode: t.tableMode, tableNumber: t.tableNumber, note: note.value,
    };
  }
  function saveDraft() { if (!ready) return; try { sessionStorage.setItem(DRAFT_KEY, R.draftToStorage(currentDraft())); } catch (_) { /* ฟอร์มยังใช้ได้ */ } }
  /** เวลา => โต๊ะ => สรุป => ร่าง (เรียกเมื่อบริการ/ช่าง/วัน/เวลาเปลี่ยน) */
  function refreshAll() { renderTimes(); refreshTables(); updatePreview(); saveDraft(); }

  grid.addEventListener('change', (e) => {
    const input = e.target.closest('input[name="service"]'); if (!input) return;
    const id = Number(input.value);
    selectedOrder = input.checked ? [...selectedOrder.filter((x) => x !== id), id] : selectedOrder.filter((x) => x !== id);
    refreshAll();
  });
  stylist.addEventListener('change', refreshAll);
  date.addEventListener('change', () => { refreshAll(); loadBusy(); });
  timeInput.addEventListener('change', refreshAll);
  note.addEventListener('change', saveDraft);
  document.addEventListener('my88-languagechange', updatePreview);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    renderTimes();
    if (!selectedOrder.length) {
      $('booking-service-error').hidden = false; panel.open = true; inputs()[0]?.focus();
      return;
    }
    if (!date.reportValidity() || !timeInput.reportValidity()) return;
    if (!picker.valid()) { $('booking-seats').scrollIntoView({ block: 'center' }); picker.focus(); return; }
    saveDraft();
    location.href = 'booking-summary.html';
  });

  async function init() {
    grid.replaceChildren(el('p', 'booking-selection-empty', 'กำลังโหลดบริการ…'));
    try {
      const cat = await C.load();
      hours = cat.shop?.hours || [];
      maxDate = cat.shop?.max_booking_date || '';
      services.clear();
      cat.services.forEach((s) => services.set(s.service_id, s));
      catalogCategories = cat.service_categories;
      renderServiceCards(cat.services, cat.service_categories);
      stylist.replaceChildren(new Option('ไม่ระบุช่าง', ''), ...cat.stylists.map((s) => new Option(s.staff_name, String(s.staff_id))));
      stylistIds = cat.stylists.map((s) => s.staff_id);
      const wantStylist = params.get('stylist') ?? (draft.staffId != null ? String(draft.staffId) : '');
      if ([...stylist.options].some((o) => o.value === wantStylist)) stylist.value = wantStylist;
      // บริการ: จากร่างเดิม + ?service=1,4 (ลิงก์จากหน้าบริการ)
      const requested = params.getAll('service').flatMap((v) => v.split(',')).map(Number).filter(Boolean);
      // + ที่เลือกค้างไว้ในตะกร้าหน้าบริการ (มาทางเมนูโดยไม่กดปุ่มในตะกร้า) — รับมาครั้งเดียวแล้วล้างตะกร้า
      let basket = [];
      try { basket = (JSON.parse(sessionStorage.getItem('salon.services.selection') || '[]') || []).map(Number); sessionStorage.removeItem('salon.services.selection'); } catch (_) { basket = []; }
      selectedOrder = [...new Set([...draft.serviceIds, ...requested, ...basket])].filter((id) => services.has(id));
      inputs().forEach((i) => { i.checked = selectedOrder.includes(Number(i.value)); });
      if (requested.length || params.has('stylist')) {
        try { const url = new URL(location.href); url.searchParams.delete('service'); url.searchParams.delete('stylist'); history.replaceState(history.state, '', url.pathname + url.search + url.hash); } catch (_) { /* ignore */ }
      }
      if (!selectedOrder.length) panel.open = true;
      date.value = draft.date || '';
      if ([...note.options].some((o) => o.value === draft.note)) note.value = draft.note;
      ready = true;
      refreshAll();
      loadBusy();
      applySearch();
    } catch (error) {
      panel.open = true;
      C.renderLoadError(grid, init, error);
    }
  }
  renderTimes();
  init();
})();
