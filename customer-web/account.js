/* บัญชีของฉัน (ดีไซน์ใหม่ แท็บ: ข้อมูลสมาชิก / การจองของฉัน / ประวัติการใช้บริการ / บัตรของขวัญ) — ข้อมูลจริงทั้งหมด
 * - ข้อมูลสมาชิก: GET/PUT /api/me (ส่งค่าเดิมกลับทุกครั้ง เพราะ PUT /me เขียนทับชื่อ/วันเกิด/ที่อยู่)
 * - ข้อมูลสุขภาพ: แก้ได้ ต้องติ๊กยินยอมทุกครั้ง => PUT /api/me/health เก็บเป็นฉบับใหม่ (ร้านเห็นประวัติทุกฉบับ)
 * - การจอง: GET /api/me/appointments, เลื่อนนัด PATCH /api/me/appointments/:id (+ โต๊ะว่างจาก /me/appointments/:id/tables), ยกเลิก POST …/cancel
 * - บัตรของขวัญ: GET /api/me/vouchers
 * - แจ้งเตือนจากร้าน (ยืนยัน/แก้/ยกเลิกนัด): GET /api/me/notifications, กดรับทราบ POST …/read
 * window.SalonMe = Promise ของ GET /me (service-history.js ใช้ร่วม)
 */
(() => {
  if (!window.SalonApi.requireLogin()) { window.SalonMe = new Promise(() => {}); return; }
  const A = window.SalonApi, C = window.SalonCatalog, R = window.MY88BookingRules, H = window.MY88HealthForm, N = window.MY88Notices;
  const $ = (id) => document.getElementById(id);
  const TZ = 'Asia/Bangkok';
  const STATUS = { PENDING: 'รอร้านยืนยัน', CONFIRMED: 'ร้านยืนยันแล้ว', IN_SERVICE: 'กำลังรับบริการ', DONE: 'เสร็จแล้ว', CANCELLED: 'ยกเลิกแล้ว', NO_SHOW: 'ไม่ได้มาตามนัด' };
  const MEDIA = { review: 'ลงแบบเห็นหน้าได้ แต่ส่งให้ตรวจสอบก่อน', anonymous: 'ลงได้แบบไม่เห็นหน้าว่าเป็นใคร', none: 'ไม่อนุญาตให้ลงรูปในสื่อโซเชียล' };
  const OCCUPATIONS = ['กำลังศึกษา', 'ข้าราชการ', 'พนักงานบริษัท', 'ธุรกิจส่วนตัว', 'อื่น ๆ'];
  const DISCOVERIES = ['เคยเห็นหน้าร้าน', 'เห็นฟีดในเฟซบุ๊ก', 'ค้นหาในกูเกิล/เฟซบุ๊ก', 'มีคนแนะนำ'];
  const node = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const icon = (name) => (window.MY88Icons ? window.MY88Icons.create(name) : document.createTextNode(''));
  const dateText = (v, opts = {}) => new Date(v).toLocaleDateString('th-TH', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric', ...opts });
  const ymd = (v) => new Date(v).toLocaleDateString('sv-SE', { timeZone: TZ });
  const hhmm = (v) => new Date(v).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });

  let me = null;
  window.SalonMe = A.api('/me');
  $('logout-btn').addEventListener('click', () => (window.MY88Logout ? window.MY88Logout() : A.logout()));

  // ================= ข้อมูลสมาชิก =================
  const splitName = (full) => { const s = String(full || '').trim(), i = s.indexOf(' '); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1).trim()]; };
  function updateHeader() {
    const [first, last] = splitName(me.customer_name);
    const avatar = $('member-avatar'); avatar.replaceChildren();
    const initials = window.getUserInitials?.({ firstName: first, lastName: last });
    if (initials) avatar.textContent = initials; else avatar.append(icon('user'));
    $('member-name').textContent = me.customer_name || '';
    $('member-email').textContent = [me.phone, me.email].filter(Boolean).join(' · ');
  }
  const thDate = (v) => (v ? new Date(v + 'T12:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  // [key, label, type, required] — key = ช่องของ server (first/last รวมเป็น customer_name)
  const SECTIONS = [
    { id: 'personal', icon: 'user', title: 'ข้อมูลส่วนตัว', open: true,
      fields: [['first', 'ชื่อ', 'text', true], ['last', 'นามสกุล'], ['nickname', 'ชื่อเล่น'], ['dob', 'วันเกิด', 'date'], ['occupation', 'อาชีพ', 'occupation'], ['workplace', 'สถานศึกษา / ที่ทำงาน / สถานประกอบการ']],
      values: (p) => [['ชื่อ–นามสกุล', p.customer_name], ['ชื่อเล่น', p.nickname], ['วันเกิด', thDate(p.dob)], ['อาชีพ', p.occupation], ['สถานศึกษา / ที่ทำงาน / สถานประกอบการ', p.workplace]] },
    { id: 'contact', icon: 'mail', title: 'ข้อมูลการติดต่อ',
      fields: [['phone', 'เบอร์โทรศัพท์ (ใช้เข้าสู่ระบบ)', 'readonly'], ['email', 'อีเมล', 'email'], ['line_id', 'LINE ID'], ['facebook', 'Facebook']],
      values: (p) => [['เบอร์โทรศัพท์', p.phone], ['อีเมล', p.email], ['LINE ID', p.line_id], ['Facebook', p.facebook]] },
    { id: 'address', icon: 'home', title: 'ข้อมูลที่อยู่',
      fields: [['address', 'ที่อยู่'], ['subdistrict', 'แขวง / ตำบล'], ['district', 'เขต / อำเภอ'], ['province', 'จังหวัด']],
      values: (p) => [['ที่อยู่', [p.address, p.subdistrict, p.district, p.province].filter(Boolean).join(' ')]] },
    { id: 'extra', icon: 'sparkle', title: 'ข้อมูลเพิ่มเติม',
      fields: [['discovery_source', 'รู้จักร้านจาก', 'discovery'], ['referrer_name', 'ชื่อผู้แนะนำ']],
      values: (p) => [['รู้จักร้านจาก', p.discovery_source], ['ชื่อผู้แนะนำ', p.referrer_name]] },
    { id: 'health', icon: 'heart', title: 'ข้อมูลสุขภาพและประวัติการแพ้', health: true },
    { id: 'privacy', icon: 'shield', title: 'ความเป็นส่วนตัวและความยินยอม',
      fields: [['media_consent', 'การเผยแพร่รูปภาพและวิดีโอ', 'media']],
      values: (p) => [['การเผยแพร่รูปภาพและวิดีโอ', MEDIA[p.media_consent] || '']] },
  ];
  const fieldValue = (key) => {
    const [first, last] = splitName(me.customer_name);
    return key === 'first' ? first : key === 'last' ? last : me[key] == null ? '' : String(me[key]);
  };

  function addField(grid, [key, label, type = 'text', required = false]) {
    const wrap = node('div', null, 'profile-input'); wrap.dataset.field = key;
    if (type === 'media') {
      const fs = node('fieldset'); fs.append(node('legend', label));
      Object.entries(MEDIA).forEach(([value, text]) => {
        const line = node('label', null, 'profile-radio'), input = document.createElement('input');
        input.type = 'radio'; input.name = key; input.value = value; input.checked = me[key] === value;
        line.append(input, document.createTextNode(' ' + text)); fs.append(line);
      });
      wrap.append(fs); grid.append(wrap); return;
    }
    const lab = node('label', label + (required ? ' *' : type === 'readonly' ? '' : ' (ไม่บังคับ)')); lab.htmlFor = 'profile-input-' + key;
    let input;
    if (type === 'occupation' || type === 'discovery') {
      const options = type === 'occupation' ? OCCUPATIONS : DISCOVERIES;
      input = document.createElement('select'); input.append(new Option('เลือกคำตอบ', ''));
      const current = fieldValue(key);
      if (current && !options.includes(current)) input.append(new Option(current, current));
      options.forEach((v) => input.append(new Option(v, v)));
    } else {
      input = document.createElement('input');
      input.type = type === 'readonly' ? 'tel' : type;
      if (type === 'readonly') input.readOnly = true;
    }
    input.id = 'profile-input-' + key; input.name = key; input.value = fieldValue(key); input.required = required;
    wrap.append(lab, input);
    if (type === 'readonly') wrap.append(node('small', 'เปลี่ยนเบอร์โทรได้ที่ร้าน'));
    grid.append(wrap);
  }
  /** ส่งค่าเดิมของช่องที่ PUT /me เขียนทับเสมอ + ช่องที่แก้ในฟอร์มนี้ (ว่าง = ล้าง) */
  function payload(form) {
    const body = { customer_name: me.customer_name, dob: me.dob ? String(me.dob).slice(0, 10) : null, address: me.address ?? null };
    const data = new FormData(form);
    if (data.has('first')) body.customer_name = `${String(data.get('first')).trim()} ${String(data.get('last') || '').trim()}`.trim();
    data.forEach((value, key) => {
      if (key === 'first' || key === 'last' || key === 'phone') return;
      body[key] = String(value).trim() || null;
    });
    return body;
  }
  function renderView(def, body) {
    body.replaceChildren();
    if (def.health) { renderHealthView(body); return; }
    const entries = def.values(me).filter(([, v]) => typeof v === 'string' && v.trim());
    if (entries.length) {
      const dl = node('dl', null, 'profile-values');
      entries.forEach(([label, v]) => { const row = node('div', null, 'profile-value'); if (label === 'ที่อยู่') row.classList.add('is-wide'); row.append(node('dt', label), node('dd', v)); dl.append(row); });
      body.append(dl);
    } else body.append(node('p', 'ยังไม่ได้ระบุข้อมูล', 'profile-empty'));
    const edit = node('button', entries.length ? 'แก้ไขข้อมูล' : 'เพิ่มข้อมูล', 'profile-edit-button'); edit.type = 'button';
    edit.setAttribute('aria-label', (entries.length ? 'แก้ไข' : 'เพิ่ม') + def.title);
    edit.addEventListener('click', () => renderEdit(def, body));
    body.append(edit);
  }
  function renderEdit(def, body) {
    body.replaceChildren();
    const form = node('form', null, 'profile-section-form'), grid = node('div', null, 'profile-form-grid');
    def.fields.forEach((f) => addField(grid, f));
    const actions = node('div', null, 'profile-form-actions'), save = node('button', 'บันทึกข้อมูล', 'profile-save'), cancel = node('button', 'ยกเลิก', 'profile-cancel'), error = node('p', '', 'profile-error');
    save.type = 'submit'; cancel.type = 'button'; error.setAttribute('role', 'alert');
    actions.append(save, cancel); form.append(grid, actions, error); body.append(form);
    cancel.addEventListener('click', () => { renderView(def, body); body.querySelector('button')?.focus(); });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      save.disabled = true; error.textContent = '';
      try {
        const saved = await A.api('/me', { method: 'PUT', body: payload(form) });
        me = { ...me, ...saved };
        updateHeader(); renderView(def, body);
        $('profile-status').textContent = 'บันทึก' + def.title + 'เรียบร้อย';
        body.querySelector('button')?.focus();
      } catch (e) { error.textContent = e.message || 'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง'; save.disabled = false; }
    });
    form.querySelector('input:not([readonly]),select')?.focus();
  }

  // ---- ข้อมูลสุขภาพ ----
  function renderHealthView(body) {
    const rows = H.answerRows(me.health?.answers);
    if (rows.length) {
      const dl = node('dl', null, 'profile-values');
      rows.forEach(([label, v]) => { const row = node('div', null, 'profile-value is-wide'); row.append(node('dt', label), node('dd', v)); dl.append(row); });
      body.append(dl);
    } else body.append(node('p', 'ยังไม่ได้กรอกข้อมูลสุขภาพ', 'profile-empty'));
    if (me.health?.consented_at) body.append(node('p', 'บันทึกล่าสุด ' + dateText(me.health.consented_at, { hour: '2-digit', minute: '2-digit' }) + ' น.', 'profile-help'));
    body.append(node('p', 'ข้อมูลนี้ช่วยให้ช่างระวังการแพ้ระหว่างให้บริการ ทุกครั้งที่แก้ไข ร้านจะเก็บฉบับเดิมไว้เป็นประวัติ', 'profile-help'));
    const edit = node('button', rows.length ? 'แก้ไขข้อมูลสุขภาพ' : 'กรอกข้อมูลสุขภาพ', 'profile-edit-button'); edit.type = 'button';
    edit.addEventListener('click', () => renderHealthEdit(body));
    body.append(edit);
  }
  function renderHealthEdit(body) {
    body.replaceChildren();
    const form = $('health-form-template').content.firstElementChild.cloneNode(true);
    body.append(form);
    H.wire(form); H.fill(form, me.health?.answers);
    const error = form.querySelector('.profile-error'), save = form.querySelector('.profile-save');
    const consent = form.querySelector('input[name="healthConsent"]');
    const view = () => { body.replaceChildren(); renderHealthView(body); body.querySelector('button')?.focus(); };
    form.querySelector('[data-health-cancel]').addEventListener('click', view);
    consent.addEventListener('change', () => consent.setCustomValidity(''));
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      consent.setCustomValidity(consent.checked ? '' : 'กรุณายินยอมให้ร้านเก็บข้อมูลสุขภาพ');
      if (!form.reportValidity()) return;
      save.disabled = true; error.textContent = '';
      try {
        const r = await A.api('/me/health', { method: 'PUT', body: { health: H.read(form), health_consent: true } });
        me.health = { answers: r.answers, consented_at: r.consented_at, source: r.source };
        $('profile-status').textContent = 'บันทึกข้อมูลสุขภาพเรียบร้อย';
        view();
      } catch (e) { error.textContent = e.message || 'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง'; save.disabled = false; }
    });
    form.querySelector('input')?.focus();
  }

  function renderSections() {
    const root = $('profile-sections'); root.replaceChildren();
    SECTIONS.forEach((def) => {
      const details = node('details', null, 'profile-section'); details.id = 'profile-' + def.id; details.open = !!def.open;
      const summary = node('summary', null, 'profile-section-summary'), ic = node('span', null, 'profile-section-icon'), chevron = node('span', null, 'profile-chevron');
      ic.append(icon(def.icon)); chevron.append(icon('chevron-down')); ic.setAttribute('aria-hidden', 'true'); chevron.setAttribute('aria-hidden', 'true');
      summary.append(ic, node('span', def.title, 'profile-section-title'), chevron);
      const body = node('div', null, 'profile-section-body');
      details.append(summary, body); root.append(details); renderView(def, body);
    });
  }
  $('profile-edit-shortcut').addEventListener('click', () => {
    const details = $('profile-personal'); if (!details) return;
    details.open = true; details.querySelector('.profile-edit-button')?.click();
    details.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  // ================= การจองของฉัน =================
  const bookings = $('account-appointment');
  const dialog = $('cancel-dialog');
  // ข้อความแจ้งผล (เลื่อน/ยกเลิก): เห็นบนจอเหนือรายการนัด และโปรแกรมอ่านหน้าจออ่านให้
  const bookingsStatus = node('p', '', 'account-bookings-status'); bookingsStatus.id = 'bookings-status'; bookingsStatus.setAttribute('role', 'status');
  bookings.before(bookingsStatus);
  function announce(text) {
    bookingsStatus.textContent = text;
    // รายการนัดโหลดใหม่แล้วหน้าสั้นลง จอจึงค้างอยู่ท้ายเว็บ ต้องพากลับมาที่ผลลัพธ์
    bookingsStatus.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  let cancelTarget = null, cancelTrigger = null, catalogPromise = null;
  const catalog = () => (catalogPromise ||= C.load());

  function retryBox(box, message, again) {
    box.replaceChildren(node('p', message));
    const retry = node('button', 'ลองใหม่', 'outline-button'); retry.type = 'button'; retry.addEventListener('click', again);
    box.append(retry);
  }
  // doneId = นัดที่เพิ่งเลื่อนเสร็จ (ปิดฟอร์มของนัดนั้น) · ฟอร์มเลื่อนนัดอื่นที่เปิดกรอกค้างไว้ เก็บไว้ทั้งก้อนไม่ให้หาย
  async function loadBookings(doneId) {
    const open = new Map();
    bookings.querySelectorAll('.account-request-item').forEach((el) => { if (el.querySelector('.account-reschedule')) open.set(el.dataset.appointmentId, el); });
    const focused = document.activeElement;
    if (!open.size) bookings.replaceChildren(node('p', 'กำลังโหลดนัดหมาย…'));
    try {
      const rows = await A.api('/me/appointments');
      if (!rows.length) {
        const link = node('a', 'จองบริการ', 'outline-button'); link.href = 'booking.html';
        bookings.replaceChildren(node('p', 'ยังไม่มีนัดหมาย'), link);
        return;
      }
      const keep = R.keptReschedules(rows, [...open.keys()], doneId, Date.now());
      bookings.replaceChildren(...rows.map((a) => (keep.has(String(a.appointment_id)) ? open.get(String(a.appointment_id)) : bookingItem(a))));
      if (focused?.isConnected && focused !== document.activeElement && bookings.contains(focused)) focused.focus();
    } catch (e) {
      const message = 'โหลดนัดหมายไม่สำเร็จ (' + e.message + ')';
      if (!open.size) { retryBox(bookings, message, () => loadBookings()); return; }
      // มีฟอร์มเลื่อนนัดค้างอยู่: ไม่ล้างรายการ แจ้งข้อผิดพลาดไว้ด้านบนแทน
      bookings.querySelector('.bookings-reload-error')?.remove();
      const box = node('div', null, 'bookings-reload-error'); retryBox(box, message, () => loadBookings()); bookings.prepend(box);
    }
  }
  function bookingItem(a) {
    const item = node('article', null, 'account-request-item'); item.dataset.appointmentId = a.appointment_id;
    const when = dateText(a.appointment_time, { month: 'short' }) + ' เวลา ' + hhmm(a.appointment_time) + ' น.';
    item.append(node('strong', when));
    item.append(node('p', (a.services?.length ? a.services : [a.service_name || 'บริการ']).join(' · ')));
    item.append(node('p', 'ช่าง: ' + (a.staff_name || 'ไม่ระบุช่าง')));
    item.append(node('p', 'โต๊ะ: ' + (a.table_number ? (a.table_display_name || a.table_number) : 'ร้านจัดโต๊ะให้')));
    if (a.note) item.append(node('p', 'หมายเหตุ: ' + a.note));
    item.append(node('span', STATUS[a.status] || a.status, 'account-request-status status-' + String(a.status).toLowerCase()));
    const upcoming = ['PENDING', 'CONFIRMED'].includes(a.status) && new Date(a.appointment_time) > new Date();
    if (upcoming) {
      const actions = node('div', null, 'account-request-actions');
      const move = node('button', 'เลื่อนนัด', 'outline-button'); move.type = 'button'; move.setAttribute('aria-expanded', 'false');
      const cancel = node('button', 'ยกเลิก', 'outline-button'); cancel.type = 'button';
      move.addEventListener('click', () => {
        const open = item.querySelector('.account-reschedule');
        if (open) { open.remove(); move.setAttribute('aria-expanded', 'false'); return; }
        move.setAttribute('aria-expanded', 'true');
        item.append(rescheduleForm(a, () => { move.setAttribute('aria-expanded', 'false'); move.focus(); }));
      });
      cancel.addEventListener('click', () => {
        cancelTarget = a; cancelTrigger = cancel;
        $('cancel-dialog-description').textContent = `นัด ${when} จะถูกยกเลิกและแจ้งไปที่ร้าน`;
        $('cancel-dialog-error').hidden = true;
        dialog.showModal(); $('cancel-back').focus();
      });
      actions.append(move, cancel); item.append(actions);
    }
    return item;
  }

  // ---- เลื่อนนัด: วัน => เวลา (เวลาเปิดร้าน + ช่างว่าง) => โต๊ะ ----
  function thailandNow() {
    const v = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    return { date: `${v.year}-${v.month}-${v.day}`, time: `${v.hour}:${v.minute}` };
  }
  function seatMarkup() {
    const seats = node('section', null, 'booking-seat-section');
    seats.append(node('h4', 'โต๊ะรับบริการ'), node('p', 'เลือกวันและเวลาเพื่อดูโต๊ะที่ว่าง', 'seat-hint'));
    const controls = node('div', null, 'seat-controls'); controls.hidden = true;
    const auto = node('button', null, 'seat-auto'); auto.type = 'button'; auto.setAttribute('aria-pressed', 'false');
    const text = node('span'); text.append(node('strong', 'ให้ร้านเลือกโต๊ะให้'), node('small', 'ทางร้านจะจัดโต๊ะที่เหมาะสมกับบริการของคุณ'));
    const mark = node('span'); mark.setAttribute('aria-hidden', 'true'); mark.append(icon('check'));
    auto.append(text, mark);
    const legend = node('p', null, 'seat-legend');
    legend.append(node('span', 'ว่าง', 'legend-available'), node('span', 'เลือกแล้ว', 'legend-selected'), node('span', 'ไม่ว่าง', 'legend-unavailable'));
    const grid = node('div', null, 'seat-grid'); grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', 'โต๊ะรับบริการ');
    controls.append(auto, legend, grid);
    const status = node('p', '', 'seat-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    seats.append(controls, status);
    return seats;
  }
  function rescheduleForm(a, onClose) {
    const n = a.appointment_id, minutes = Number(a.total_minutes) || 60;
    const form = node('form', null, 'account-reschedule');
    form.append(node('h3', 'เลื่อนนัด'), node('p', `เลือกวันและเวลาใหม่ (ใช้เวลาประมาณ ${C.minutes(minutes)}) ร้านจะยืนยันนัดใหม่อีกครั้ง`, 'profile-help'));
    const grid = node('div', null, 'profile-form-grid');
    const dateWrap = node('div', null, 'profile-input'), timeWrap = node('div', null, 'profile-input');
    const dLabel = node('label', 'วันที่ *'), date = document.createElement('input'); date.type = 'date'; date.required = true; date.id = 'reschedule-date-' + n; dLabel.htmlFor = date.id;
    const tLabel = node('label', 'เวลา *'), time = document.createElement('select'); time.required = true; time.id = 'reschedule-time-' + n; tLabel.htmlFor = time.id;
    dateWrap.append(dLabel, date); timeWrap.append(tLabel, time); grid.append(dateWrap, timeWrap);
    const seats = seatMarkup();
    const actions = node('div', null, 'profile-form-actions'), save = node('button', 'ยืนยันเลื่อนนัด', 'profile-save'), close = node('button', 'ปิด', 'profile-cancel');
    save.type = 'submit'; close.type = 'button'; actions.append(save, close);
    const error = node('p', '', 'profile-error'); error.setAttribute('role', 'alert');
    form.append(grid, seats, actions, error);

    const initial = a.table_mode === 'manual' && a.table_number ? { tableMode: 'manual', tableNumber: a.table_number } : { tableMode: 'auto' };
    const picker = window.MY88TablePicker({ root: seats, initial, load: (q) => A.api(`/me/appointments/${n}/tables?` + q) });
    let maxDate = '';
    let hours = [], stylistIds = [], busy = { date: '', list: [] };
    let want = hhmm(a.appointment_time); // เริ่มจากเวลานัดเดิม จนกว่าลูกค้าจะเลือกเวลาเอง
    const now = thailandNow(); date.min = now.date;
    const oldDate = ymd(a.appointment_time), oldTime = hhmm(a.appointment_time);
    function renderTimes() {
      const keep = time.value || want;
      const day = date.value && date.value >= now.date && !(maxDate && date.value > maxDate) ? date.value : '';
      const slots = R.slotsFor(day, hours, minutes);
      // ไม่นับนัดนี้เองตอนดูว่าช่างว่างไหม
      const list = busy.date === day ? busy.list.slice() : [];
      if (day === oldDate) { const i = list.findIndex((b) => (b.staff_id ?? null) === (a.staff_id ?? null) && b.start === oldTime); if (i >= 0) list.splice(i, 1); }
      const free = new Set(busy.date === day ? R.freeSlots(slots, list, a.staff_id ?? null, minutes, stylistIds) : slots);
      time.replaceChildren(new Option(day ? (slots.length ? 'เลือกเวลา' : 'วันนี้ไม่มีเวลาที่ว่างพอ') : 'เลือกวันก่อน', ''));
      slots.forEach((s) => { const o = new Option(free.has(s) ? s : s + ' (ไม่ว่าง)', s); o.disabled = (day === now.date && s <= now.time) || !free.has(s); time.append(o); });
      time.value = [...time.options].some((o) => o.value === keep && !o.disabled) ? keep : '';
    }
    if (oldDate >= now.date) date.value = oldDate; // เลื่อนแค่ชั่วโมงเดียวไม่ต้องเลือกวันเดิมใหม่
    const refreshTables = () => picker.refresh({ date: date.value, time: time.value, serviceIds: null });
    const loadDay = async () => {
      renderTimes(); refreshTables();
      const day = date.value; if (!day) return;
      try {
        const r = await A.api('/public/availability?date=' + encodeURIComponent(day), { auth: false });
        if (date.value !== day) return;
        busy = { date: day, list: r.busy || [] }; renderTimes(); refreshTables();
      } catch (_) { /* server ตรวจซ้ำตอนบันทึก */ }
    };
    date.addEventListener('change', loadDay);
    time.addEventListener('change', () => { want = ''; refreshTables(); });
    close.addEventListener('click', () => { form.remove(); onClose(); });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (!picker.valid()) { error.textContent = 'กรุณาเลือกโต๊ะที่ว่าง หรือให้ร้านเลือกโต๊ะให้'; picker.focus(); return; }
      const t = picker.selection();
      const sameTable = t.tableMode === initial.tableMode && (t.tableMode !== 'manual' || t.tableNumber === initial.tableNumber);
      if (date.value === oldDate && time.value === oldTime && sameTable) { error.textContent = 'ยังไม่ได้เปลี่ยนวัน เวลา หรือโต๊ะ'; time.focus(); return; }
      save.disabled = true; error.textContent = '';
      try {
        await A.api(`/me/appointments/${n}`, { method: 'PATCH', body: { appointment_time: `${date.value}T${time.value}:00`, table_mode: t.tableMode, table_number: t.tableMode === 'manual' ? t.tableNumber : null } });
        await loadBookings(n);
        announce('เลื่อนนัดแล้ว รอร้านยืนยันนัดใหม่');
      } catch (e) { error.textContent = e.message || 'เลื่อนนัดไม่สำเร็จ กรุณาลองอีกครั้ง'; save.disabled = false; }
    });
    renderTimes();
    catalog().then((cat) => { hours = cat.shop?.hours || []; maxDate = cat.shop?.max_booking_date || ''; date.max = maxDate; stylistIds = cat.stylists.map((s) => s.staff_id); return loadDay(); })
      .catch((e) => { error.textContent = 'โหลดเวลาเปิดร้านไม่ได้ (' + e.message + ')'; });
    requestAnimationFrame(() => date.focus());
    return form;
  }

  $('cancel-back').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { if (cancelTrigger?.isConnected) cancelTrigger.focus(); });
  $('cancel-confirm').addEventListener('click', async () => {
    if (!cancelTarget) return;
    const button = $('cancel-confirm'); button.disabled = true;
    try {
      await A.api(`/me/appointments/${cancelTarget.appointment_id}/cancel`, { method: 'POST' });
      cancelTarget = null; dialog.close();
      await loadBookings();
      announce('ยกเลิกนัดแล้ว');
    } catch (e) { $('cancel-dialog-error').textContent = e.message || 'ยกเลิกไม่สำเร็จ'; $('cancel-dialog-error').hidden = false; }
    finally { button.disabled = false; }
  });

  // ================= บัตรของขวัญ =================
  const voucherBox = $('account-voucher-list');
  async function loadVouchers() {
    voucherBox.replaceChildren(node('p', 'กำลังโหลดบัตรของขวัญ…'));
    try {
      const list = await A.api('/me/vouchers');
      voucherBox.replaceChildren();
      if (!list.length) {
        const link = node('a', 'ดูบัตรของขวัญ', 'outline-button'); link.href = 'gift-voucher.html';
        voucherBox.append(node('p', 'ยังไม่มีบัตรของขวัญ'), link);
        return;
      }
      list.forEach((v) => {
        const item = node('article', null, 'account-voucher-item' + (v.usable ? '' : ' is-used'));
        item.append(node('strong', v.voucher_name));
        if (v.legacy) {
          item.append(node('p', 'บัตรแบบเดิม — สอบถามร้าน'));
        } else {
          item.append(node('p', v.service_name));
          item.append(node('p', `ใช้ไปแล้ว ${v.used_count} จาก ${v.total_uses} ครั้ง · เหลือ ${Number(v.remaining_treatments)} ครั้ง`));
          item.append(node('p', `ใช้ไปแล้วมูลค่า ${C.baht(v.used_value)}`));
        }
        item.append(node('small', (new Date(v.expired_at) < new Date() ? 'หมดอายุเมื่อ ' : 'ใช้ได้ถึง ') + dateText(v.expired_at)));
        const soon = v.usable ? N.expiryText(v.expired_at) : '';
        if (soon) item.append(node('span', soon, 'account-voucher-soon'));
        if (v.description) item.append(node('small', v.description));
        if (v.uses_history?.length) {
          const uses = node('ul', null, 'account-voucher-uses');
          uses.setAttribute('aria-label', 'วันที่ใช้แพ็กเกจ');
          v.uses_history.forEach((u) => uses.append(node('li', `ใช้เมื่อ ${dateText(u.used_at)}`)));
          item.append(uses);
        }
        item.append(node('span', v.usable ? 'ใช้ได้' : 'ใช้ไม่ได้แล้ว', 'account-request-status ' + (v.usable ? 'status-confirmed' : 'status-cancelled')));
        voucherBox.append(item);
      });
    } catch (e) { retryBox(voucherBox, 'โหลดบัตรของขวัญไม่สำเร็จ (' + e.message + ')', loadVouchers); }
  }

  // ================= แจ้งเตือนจากร้าน =================
  const noticeBox = $('account-notices');
  async function loadNotices() {
    let unread;
    try { unread = (await A.api('/me/notifications')).filter((n) => !n.is_read); } catch (_) { return; } // ไม่ใช่เนื้อหาหลัก: โหลดไม่ได้ให้หน้าเดิมใช้ต่อได้
    noticeBox.hidden = !unread.length;
    if (!unread.length) { noticeBox.replaceChildren(); return; }
    const list = node('ul');
    unread.forEach((n) => {
      const t = N.noticeText(n), li = node('li'); li.append(node('strong', t.title), ...t.lines.map((x) => node('span', x)));
      if (n.kind !== 'BOOKING_CONFIRMED') li.append(node('span', 'มีข้อสงสัย โทรหาร้านได้ที่ 099 239 9535'));
      list.append(li);
    });
    const ok = node('button', 'รับทราบ', 'outline-button'); ok.type = 'button';
    ok.addEventListener('click', async () => {
      ok.disabled = true;
      try { await A.api('/me/notifications/read', { method: 'POST', body: { up_to: unread[0].notification_id } }); await loadNotices(); } catch (_) { ok.disabled = false; }
    });
    noticeBox.replaceChildren(node('h2', 'แจ้งเตือนจากร้าน'), list, ok);
  }
  // เปิดหน้าค้างไว้แล้วกลับมาดู: โหลดแจ้งเตือนและสถานะนัดล่าสุด
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadNotices(); loadBookings(); } });

  window.SalonMe.then((data) => { me = data; updateHeader(); renderSections(); })
    .catch((e) => { $('profile-status').textContent = 'โหลดข้อมูลสมาชิกไม่สำเร็จ (' + e.message + ') กรุณารีเฟรชหน้า'; });
  document.addEventListener('my88-languagechange', () => { if (me) { updateHeader(); renderSections(); } });
  loadBookings();
  loadVouchers();
  loadNotices();
})();
