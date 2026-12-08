/* หน้าจองคิว — บริการ/ช่าง/เวลาเปิดร้านจากระบบจริง แล้วส่งต่อไปหน้าสรุปผ่าน sessionStorage['salon.booking.draft']
 * draft = { service_ids: number[], staff_id: number|null, date: 'YYYY-MM-DD', time: 'HH:MM', note: string }
 */
(() => {
  if (!window.SalonApi.requireLogin()) return;
  const C = window.SalonCatalog;
  const DRAFT_KEY = 'salon.booking.draft';
  const $ = (id) => document.getElementById(id);
  const form = $('booking-form'), grid = $('booking-service-grid'), stylist = $('stylist');
  const date = $('date'), timeInput = $('time'), note = $('booking-note'), nameInput = $('name'), contact = $('email');
  const panel = document.querySelector('.booking-service-options');
  const params = new URLSearchParams(location.search);

  let draft = {};
  try { draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || '{}') || {}; } catch (_) { draft = {}; }
  const services = new Map(); // service_id → service
  let selectedOrder = [];
  let shop = { open: '10:00', close: '20:00' };
  let stylistIds = [];
  let busy = { date: '', list: [] }; // ช่วงที่ช่างไม่ว่างของวันที่เลือก (GET /api/public/availability)

  // ---- ผู้จอง: ข้อมูลจากบัญชี (แก้ไม่ได้ในหน้านี้) ----
  nameInput.readOnly = true; contact.readOnly = true;
  nameInput.value = window.SalonApi.currentUser()?.name || '';
  window.SalonApi.api('/me').then((me) => {
    nameInput.value = me.customer_name || nameInput.value;
    if (me.email) { contact.value = me.email; return; }
    contact.type = 'tel'; contact.value = me.phone || '';
    const label = document.querySelector('label[for="email"]'); if (label) label.textContent = 'เบอร์โทร';
  }).catch(() => { /* ชื่อจาก token ยังแสดงอยู่ */ });

  // ---- เวลา: นับตามเวลาประเทศไทย ----
  function thailandNow() {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    const v = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return { date: `${v.year}-${v.month}-${v.day}`, time: `${v.hour}:${v.minute}` };
  }
  const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + (m || 0); };
  const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  function renderTimes() {
    const keep = timeInput.value || draft.time || '';
    timeInput.replaceChildren(new Option('เลือกเวลา', ''));
    for (let m = toMin(shop.open); m < toMin(shop.close); m += 30) timeInput.append(new Option(toHHMM(m), toHHMM(m)));
    timeInput.value = keep;
  }
  // กันจองทับ (กติกาเดียวกับ server): ช่างหนึ่งคนรับทีละคิว นับเวลาตามบริการที่เลือก;
  // "ไม่ระบุช่าง" ต้องเหลือช่างว่าง 1 คน — server ตรวจซ้ำอีกครั้งตอนส่งจอง
  function selectedMinutes() {
    const total = selectedOrder.reduce((sum, id) => sum + Number(services.get(id)?.duration_minutes || 60), 0);
    return total || 60;
  }
  function slotTaken(hhmm) {
    if (busy.date !== date.value || !busy.list.length) return false;
    const start = toMin(hhmm), end = start + selectedMinutes();
    const overlap = busy.list.filter((b) => toMin(b.start) < end && toMin(b.end) > start);
    const taken = new Set(overlap.filter((b) => b.staff_id != null).map((b) => b.staff_id));
    const unassigned = overlap.filter((b) => b.staff_id == null).length;
    const free = stylistIds.filter((id) => !taken.has(id)).length;
    const staff = stylist.value ? Number(stylist.value) : null;
    return staff != null ? taken.has(staff) || free - 1 < unassigned : free - unassigned < 1;
  }
  async function loadBusy() {
    const day = date.value;
    if (!day || busy.date === day) return;
    try {
      const r = await window.SalonApi.api('/public/availability?date=' + encodeURIComponent(day), { auth: false });
      if (date.value !== day) return; // เปลี่ยนวันระหว่างโหลด
      busy = { date: day, list: r.busy || [] };
      updateAvailableTimes(); updatePreview(); saveDraft();
    } catch (_) { /* โหลดไม่ได้ → ยังเลือกได้ทุกเวลา server จะแจ้งถ้าไม่ว่าง */ }
  }
  function updateAvailableTimes() {
    const now = thailandNow();
    date.min = now.date;
    // วันอาทิตย์ร้านเปิด 13:00 (ตามเวลาเปิดที่ร้านแจ้งไว้บนหน้านี้)
    const sunday = date.value && new Date(date.value + 'T00:00:00Z').getUTCDay() === 0;
    [...timeInput.options].forEach((o) => {
      const full = !!o.value && slotTaken(o.value);
      o.disabled = !!o.value && (full || (!date.value || date.value < now.date) || (sunday && o.value < '13:00') || (date.value === now.date && o.value <= now.time));
      if (o.value) o.textContent = full ? o.value + ' (ไม่ว่าง)' : o.value;
    });
    if (timeInput.selectedOptions[0]?.disabled) timeInput.value = '';
    date.setCustomValidity(date.value && date.value < now.date ? 'กรุณาเลือกวันที่ไม่ย้อนหลังตามเวลาประเทศไทย' : '');
  }

  // ---- การ์ดบริการ (โครงเดียวกับดีไซน์เดิม) ----
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function card(s, categoryName) {
    const label = el('label', 'booking-service-card');
    const input = el('input'); input.type = 'checkbox'; input.name = 'service'; input.value = String(s.service_id);
    const content = el('span', 'service-card-content');
    const heading = el('span', 'service-card-heading');
    const mark = el('span', 'service-card-mark'); mark.setAttribute('aria-hidden', 'true');
    heading.append(el('strong', 'service-card-name', s.service_name), mark);
    const meta = el('span', 'service-card-meta', `เริ่มต้น ${C.baht(s.price)} · ประมาณ ${C.minutes(s.duration_minutes)}`);
    const state = el('span', 'service-card-state'); state.setAttribute('aria-hidden', 'true');
    state.append(el('span', 'state-unselected', 'เพิ่มบริการ'), el('span', 'state-selected', 'เลือกแล้ว'));
    content.append(heading);
    if (categoryName) content.append(el('span', 'service-card-description', categoryName));
    content.append(meta, state);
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
    $('booking-live-service').textContent = 'บริการ: ' + (names.length ? names.join(' และ ') : 'ยังไม่ได้เลือก');
    if (names.length) $('booking-service-error').hidden = true;
    $('booking-live-stylist').textContent = 'ช่าง: ' + (stylist.selectedOptions[0]?.textContent || 'ไม่ระบุช่าง');
    const price = list.reduce((s, x) => s + Number(x.price || 0), 0), mins = list.reduce((s, x) => s + Number(x.duration_minutes || 0), 0);
    $('booking-live-estimate').textContent = names.length ? C.baht(price) : '—';
    $('booking-live-duration').textContent = names.length ? C.minutes(mins) : '—';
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
  }

  function currentDraft() {
    return {
      service_ids: selectedOrder.slice(),
      staff_id: stylist.value ? Number(stylist.value) : null,
      date: date.value, time: timeInput.value, note: note.value.trim(),
    };
  }
  function saveDraft() { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(currentDraft())); } catch (_) { /* ฟอร์มยังใช้ได้ */ } }

  grid.addEventListener('change', (e) => {
    const input = e.target.closest('input[name="service"]'); if (!input) return;
    const id = Number(input.value);
    selectedOrder = input.checked ? [...selectedOrder.filter((x) => x !== id), id] : selectedOrder.filter((x) => x !== id);
    updateAvailableTimes(); updatePreview(); saveDraft();
  });
  [stylist, date, timeInput].forEach((x) => x.addEventListener('change', () => { updateAvailableTimes(); updatePreview(); }));
  date.addEventListener('change', loadBusy);
  form.addEventListener('input', saveDraft);
  form.addEventListener('change', saveDraft);
  document.addEventListener('my88-languagechange', updatePreview);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    updateAvailableTimes();
    if (!date.reportValidity() || !timeInput.reportValidity()) return;
    if (!selectedOrder.length) {
      $('booking-service-error').hidden = false; panel.open = true; inputs()[0]?.focus();
      return;
    }
    saveDraft();
    location.href = 'booking-summary.html';
  });

  async function init() {
    grid.replaceChildren(el('p', 'booking-selection-empty', 'กำลังโหลดบริการ…'));
    try {
      const cat = await C.load();
      shop = { open: cat.shop.open || shop.open, close: cat.shop.close || shop.close };
      services.clear();
      cat.services.forEach((s) => services.set(s.service_id, s));
      catalogCategories = cat.service_categories;
      renderServiceCards(cat.services, cat.service_categories);
      // ช่าง: "ไม่ระบุช่าง" + ช่างทุกคน + เจ้าของร้าน
      stylist.replaceChildren(new Option('ไม่ระบุช่าง', ''), ...cat.stylists.map((s) => new Option(s.staff_name, String(s.staff_id))));
      stylistIds = cat.stylists.map((s) => s.staff_id);
      const wantStylist = params.get('stylist') ?? (draft.staff_id != null ? String(draft.staff_id) : '');
      if ([...stylist.options].some((o) => o.value === wantStylist)) stylist.value = wantStylist;
      // บริการ: จาก draft เดิม + ?service=1,4 (ลิงก์จากหน้าบริการ)
      const requested = params.getAll('service').flatMap((v) => v.split(',')).map(Number).filter(Boolean);
      selectedOrder = [...new Set([...(Array.isArray(draft.service_ids) ? draft.service_ids : []), ...requested])].filter((id) => services.has(id));
      inputs().forEach((i) => { i.checked = selectedOrder.includes(Number(i.value)); });
      if (requested.length || params.has('stylist')) {
        try { const url = new URL(location.href); url.searchParams.delete('service'); url.searchParams.delete('stylist'); history.replaceState(history.state, '', url.pathname + url.search + url.hash); } catch (_) { /* ignore */ }
      }
      if (!selectedOrder.length) panel.open = true;
      renderTimes();
      date.value = draft.date || '';
      note.value = draft.note || '';
      updateAvailableTimes();
      updatePreview();
      saveDraft();
      loadBusy();
      applySearch();
    } catch (error) {
      panel.open = true;
      C.renderLoadError(grid, init, error);
    }
  }
  renderTimes();
  updateAvailableTimes();
  init();
})();
