/* เลือกโต๊ะรับบริการ (หน้าจอง) — ข้อมูลจริงจาก GET /api/public/tables (เฉพาะโต๊ะที่รับบริการที่เลือก + ว่างหรือไม่)
 * const picker = MY88TablePicker({ root, initial: { tableMode, tableNumber }, onChange, load })
 *   load(query: URLSearchParams) => Promise<{ tables }>  (ค่าเริ่มต้น GET /public/tables; หน้าเลื่อนนัดใช้ /me/appointments/:id/tables)
 *   picker.refresh({ date, time, serviceIds })  โหลดโต๊ะใหม่ (เปลี่ยนบริการ/วัน/เวลา) — โต๊ะที่เลือกไว้ไม่ว่างแล้ว => กลับเป็น "ร้านเลือกให้" + แจ้ง
 *   picker.selection() => { tableMode: 'auto'|'manual', tableNumber, label }
 *   picker.valid() => เลือกโต๊ะที่ว่างอยู่ หรือให้ร้านเลือกและยังมีโต๊ะว่าง
 */
window.MY88TablePicker = function ({ root, initial = {}, onChange = () => {}, load = (q) => window.SalonApi.api('/public/tables?' + q, { auth: false }) }) {
  const grid = root.querySelector('.seat-grid'), hint = root.querySelector('.seat-hint'), status = root.querySelector('.seat-status');
  const auto = root.querySelector('.seat-auto'), controls = root.querySelector('.seat-controls');
  let mode = initial.tableMode === 'manual' && initial.tableNumber ? 'manual' : 'auto';
  let tableNumber = mode === 'manual' ? initial.tableNumber : null;
  let options = [], ready = false, version = 0;
  const make = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  const label = (t) => t.display_name || t.table_number;
  function seatIcon() {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 32 32'); svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M9 15V8a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v7M6 15v4a4 4 0 0 0 4 4h12a4 4 0 0 0 4-4v-4M10 16h12M16 23v5M10 29h12');
    ['fill:none', 'stroke:currentColor', 'stroke-width:1.8', 'stroke-linecap:round', 'stroke-linejoin:round'].forEach((p) => { const [k, v] = p.split(':'); path.setAttribute(k, v); });
    svg.append(path);
    return svg;
  }
  const fullMessage = () => (!options.length ? 'ไม่มีโต๊ะที่รับบริการที่เลือกครบทุกอย่าง ร้านจะจัดโต๊ะให้'
    : !options.some((t) => t.available) ? 'ไม่มีโต๊ะว่างในช่วงเวลานี้ กรุณาเลือกเวลาอื่น' : '');

  function paint() {
    auto.setAttribute('aria-pressed', String(mode === 'auto'));
    grid.replaceChildren(...options.map((t) => {
      const selected = mode === 'manual' && t.table_number === tableNumber;
      const button = make('button', undefined, 'seat-card'); button.type = 'button'; button.disabled = !t.available;
      button.dataset.tableNumber = t.table_number; button.setAttribute('aria-pressed', String(selected));
      const mark = make('span', undefined, 'seat-check'); mark.setAttribute('aria-hidden', 'true');
      if (selected && window.MY88Icons) mark.append(window.MY88Icons.create('check'));
      button.append(mark, seatIcon(), make('strong', label(t)), make('span', selected ? 'เลือกแล้ว' : t.available ? 'ว่าง' : 'ไม่ว่าง', 'seat-card-status'));
      button.addEventListener('click', () => { mode = 'manual'; tableNumber = t.table_number; status.textContent = ''; paint(); grid.querySelector(`[data-table-number="${CSS.escape(t.table_number)}"]`)?.focus(); onChange(); });
      return button;
    }));
  }
  auto.addEventListener('click', () => { mode = 'auto'; tableNumber = null; status.textContent = fullMessage(); paint(); onChange(); });

  async function refresh({ date, time, serviceIds }) {
    const current = ++version; ready = false;
    // serviceIds = null: ผู้โหลดรู้บริการเอง (เลื่อนนัด)
    if (!date || !time || (serviceIds && !serviceIds.length)) { hint.hidden = false; controls.hidden = true; status.textContent = ''; return; }
    hint.hidden = true; controls.hidden = false; auto.disabled = true;
    grid.replaceChildren(...Array.from({ length: 4 }, () => { const p = make('span', undefined, 'seat-skeleton'); p.setAttribute('aria-hidden', 'true'); return p; }));
    grid.classList.add('is-loading'); grid.setAttribute('aria-busy', 'true'); status.textContent = 'กำลังตรวจสอบโต๊ะ';
    try {
      const q = new URLSearchParams({ date, time });
      if (serviceIds) q.set('service_ids', serviceIds.join(','));
      const r = await load(q);
      if (current !== version) return;
      options = r.tables || []; ready = true; auto.disabled = false;
      if (mode === 'manual' && !options.some((t) => t.table_number === tableNumber && t.available)) {
        mode = 'auto'; tableNumber = null;
        status.textContent = 'โต๊ะที่เลือกไว้ไม่ว่างหรือไม่รับบริการนี้แล้ว ร้านจะจัดโต๊ะให้ หรือเลือกโต๊ะใหม่';
        onChange();
      } else { status.textContent = fullMessage(); if (mode === 'manual') onChange(); } // ได้ชื่อโต๊ะแล้ว ให้สรุปแสดงชื่อแทนรหัส
      paint();
    } catch (error) {
      if (current !== version) return;
      options = []; ready = true; auto.disabled = false; mode = 'auto'; tableNumber = null; paint(); // โหลดไม่ได้: ให้ร้านเลือกโต๊ะ (server ตรวจอีกครั้งตอนยืนยัน)
      status.textContent = error.message || 'ตรวจสอบโต๊ะไม่ได้ กรุณาลองอีกครั้ง';
    } finally {
      if (current === version) { grid.classList.remove('is-loading'); grid.removeAttribute('aria-busy'); }
    }
  }
  function selection() {
    const t = options.find((x) => x.table_number === tableNumber);
    return { tableMode: mode, tableNumber, label: mode === 'manual' ? (t ? label(t) : tableNumber) : null };
  }
  /** ส่งต่อได้: เลือกโต๊ะที่ว่าง หรือร้านเลือกให้ (ต้องมีโต๊ะว่าง ถ้ามีโต๊ะที่รับบริการนี้) */
  function valid() {
    if (!ready) return false;
    if (mode === 'manual') return options.some((t) => t.table_number === tableNumber && t.available);
    return !options.length || options.some((t) => t.available);
  }
  paint();
  return { refresh, selection, valid, focus() { (grid.querySelector('button:not(:disabled)') || auto).focus(); } };
};
