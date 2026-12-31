/* ประวัติการเข้ารับบริการ — จาก me.history (ประวัติทำผมที่ช่างบันทึกในระบบร้าน) ผ่าน window.SalonMe ของ account.js */
(() => {
  const root = document.getElementById('panel-service-history') || document.getElementById('service-history'); if (!root || !window.SalonMe) return;
  const $ = (id) => document.getElementById(id), list = $('service-history-list'), status = $('service-history-status'), filters = $('service-history-filters'), summary = $('service-history-summary'), dialog = $('service-history-dialog');
  let records = null, visits = 0, trigger = null;
  const TZ = 'Asia/Bangkok';
  const date = (value) => new Date(value + 'T12:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
  const node = (tag, text, cls) => { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (cls) el.className = cls; return el; };
  function addDetail(dl, label, value) { if (value === undefined || value === null || value === '') return; const row = node('div'); row.append(node('dt', label), node('dd', String(value))); dl.append(row); }

  function toRecord(h) {
    const at = new Date(h.created_at);
    const service = window.MY88Notices.serviceName(h);
    return {
      id: h.history_id, service, category: service, stylist: h.staff_name || 'ไม่ระบุช่าง',
      date: at.toLocaleDateString('sv-SE', { timeZone: TZ }),
      time: at.toLocaleTimeString('th-TH', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) + ' น.',
      chemicals: (h.chemicals || []).map((c) => `${c.product_name} ${Number(c.quantity_used).toLocaleString('th-TH')} ${c.unit || ''}`.trim()).join(', '),
      note: h.hair_condition,
    };
  }

  function openRecord(record, button) {
    trigger = button; const content = $('service-history-detail'); content.replaceChildren();
    content.append(node('h3', record.service));
    const dl = node('dl');
    addDetail(dl, 'วันที่', date(record.date)); addDetail(dl, 'เวลา', record.time); addDetail(dl, 'ช่าง', record.stylist);
    addDetail(dl, 'ผลิตภัณฑ์ที่ใช้', record.chemicals); addDetail(dl, 'สภาพผม / โน้ตจากช่าง', record.note);
    content.append(dl); dialog.showModal();
  }
  function render() {
    if (!records) return;
    const q = $('history-search').value.trim().toLocaleLowerCase(), from = $('history-from').value, to = $('history-to').value, category = $('history-category').value;
    const shown = records.filter((r) => (!q || r.service.toLocaleLowerCase().includes(q)) && (!from || r.date >= from) && (!to || r.date <= to) && (!category || r.category === category));
    shown.sort((a, b) => ($('history-sort').value === 'old' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
    list.replaceChildren(); $('history-count').textContent = 'แสดง ' + shown.length + ' รายการ';
    if (!shown.length) {
      const empty = node('div', undefined, 'history-empty');
      empty.append(node('strong', records.length ? 'ไม่พบประวัติการใช้บริการในช่วงเวลาที่เลือก' : 'ยังไม่มีประวัติการเข้ารับบริการ'), node('p', records.length ? 'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง' : 'หลังรับบริการที่ร้าน ประวัติของคุณจะแสดงที่นี่'));
      list.append(empty); return;
    }
    shown.forEach((r) => {
      const card = node('article', undefined, 'history-card'), header = node('div', undefined, 'history-card-main');
      header.append(node('p', date(r.date), 'history-date'), node('h3', r.service), node('p', r.stylist));
      const right = node('div', undefined, 'history-card-side');
      const button = node('button', 'ดูรายละเอียด', 'outline-button'); button.type = 'button';
      button.setAttribute('aria-label', 'ดูรายละเอียด ' + r.service + ' ' + date(r.date));
      button.addEventListener('click', () => openRecord(r, button));
      right.append(button); card.append(header, right); list.append(card);
    });
  }
  function renderSummary() {
    summary.replaceChildren();
    if (!records.length) { summary.hidden = true; return; }
    const latest = [...records].sort((a, b) => b.date.localeCompare(a.date))[0];
    [['จำนวนครั้ง', visits + ' ครั้ง'], ['บริการล่าสุด', date(latest.date)]].forEach(([label, value]) => {
      const box = node('div', undefined, 'history-stat'); box.append(node('span', label), node('strong', value)); summary.append(box);
    });
    summary.hidden = false;
  }
  function fillCategories() {
    const select = $('history-category');
    select.replaceChildren(new Option('ทุกประเภท', ''), ...[...new Set(records.map((r) => r.category))].sort((a, b) => a.localeCompare(b, 'th')).map((c) => new Option(c, c)));
  }
  async function load() {
    status.textContent = 'กำลังโหลดประวัติ'; list.replaceChildren(node('div', 'กำลังโหลดข้อมูล…', 'history-skeleton')); summary.hidden = true; filters.hidden = true;
    try {
      const me = await window.SalonMe;
      records = (me.history || []).map(toRecord); visits = window.MY88Notices.visitCount(me.history);
      status.textContent = ''; filters.hidden = false; fillCategories(); renderSummary(); render();
    } catch (_) {
      records = null; list.replaceChildren(); status.textContent = 'ไม่สามารถโหลดข้อมูลได้ กรุณาลองอีกครั้ง';
      const retry = node('button', 'ลองอีกครั้ง', 'outline-button'); retry.type = 'button';
      retry.addEventListener('click', () => { window.SalonMe = window.SalonApi.api('/me'); load(); });
      list.append(retry);
    }
  }
  filters.addEventListener('input', render); filters.addEventListener('change', render); filters.addEventListener('reset', () => requestAnimationFrame(render));
  $('history-dialog-close').addEventListener('click', () => dialog.close()); dialog.addEventListener('close', () => trigger?.focus());
  load();
})();
