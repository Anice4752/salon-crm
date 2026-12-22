/* หน้าสรุปการจอง — อ่านร่างจาก booking.html แล้วส่งคำขอจองจริง (POST /api/me/appointments พร้อมโต๊ะ)
 * - โต๊ะไม่ว่าง/เต็ม (409 TABLE_TAKEN / NO_TABLE) => แสดงข้อความของระบบ + ลิงก์กลับไปเลือกใหม่ ร่างยังอยู่
 * - ยกเลิก: ก่อนส่ง = ลบร่าง, หลังส่ง = ยกเลิกนัดที่เพิ่งสร้าง (POST /api/me/appointments/:id/cancel)
 */
(() => {
  if (!window.SalonApi.requireLogin()) return;
  const C = window.SalonCatalog, R = window.MY88BookingRules;
  const DRAFT_KEY = 'salon.booking.draft';
  const $ = (id) => document.getElementById(id);
  const draft = R.draftFromStorage((() => { try { return sessionStorage.getItem(DRAFT_KEY) || ''; } catch (_) { return ''; } })());
  const hasDraft = Boolean(draft.serviceIds.length && draft.date && draft.time);
  $('booking-empty').hidden = hasDraft;
  $('booking-preview').hidden = !hasDraft;
  // แถบขั้นตอนเลื่อนข้างได้บนมือถือ: ให้เห็นขั้นปัจจุบันเต็ม ๆ
  const stepsBar = document.querySelector('.booking-steps');
  if (stepsBar) stepsBar.scrollLeft = stepsBar.scrollWidth;
  if (!hasDraft) {
    // รีเฟรชหลังส่งคำขอ (ร่างถูกลบไปแล้ว): ต้องไม่ดูเหมือนจองไม่ติด
    const sent = new URLSearchParams(location.search).get('booked');
    if (/^\d+$/.test(sent || '')) {
      $('booking-empty').querySelector('h2').textContent = 'ส่งคำขอจองแล้ว';
      $('booking-empty').querySelector('p').textContent = 'เลขนัด #' + sent + ' · ดูสถานะ เลื่อน หรือยกเลิกได้ที่ "การจองของฉัน"';
      const link = $('booking-empty').querySelector('a'); link.href = 'account.html#bookings'; link.textContent = 'ดูนัดของฉัน';
    }
    return;
  }

  const confirmButton = $('confirm-booking'), cancelButton = $('cancel-booking'), dialog = $('cancel-dialog'), error = $('confirmation-error');
  const result = $('confirmation-result'), resultTitle = $('confirmation-result-title'), resultMessage = $('confirmation-result-message'), reference = $('confirmation-reference');
  const lang = () => (document.documentElement.lang === 'en' ? 'en-GB' : 'th-TH');
  let catalog = null, tableLabel = draft.tableNumber, booked = null;

  function render() {
    const byId = new Map((catalog?.services || []).map((s) => [s.service_id, s]));
    const list = draft.serviceIds.map((id) => byId.get(id)).filter(Boolean);
    $('booking-service').textContent = list.length ? list.map((s) => s.service_name).join(' และ ') : '—';
    const stylist = (catalog?.stylists || []).find((s) => s.staff_id === draft.staffId);
    $('booking-stylist').textContent = stylist ? stylist.staff_name : 'ไม่ระบุช่าง';
    $('booking-date').textContent = new Date(draft.date + 'T12:00:00').toLocaleDateString(lang(), { day: 'numeric', month: 'long', year: 'numeric' });
    const unit = document.documentElement.lang === 'en' ? '' : ' น.';
    $('booking-time').textContent = draft.time + unit;
    const minutes = list.reduce((s, x) => s + Number(x.duration_minutes || 0), 0);
    $('booking-end-time').textContent = list.length ? R.toHHMM(R.toMin(draft.time) + minutes) + unit : '—';
    $('booking-table').textContent = booked?.table_display_name || booked?.table_number
      || (draft.tableMode === 'manual' ? tableLabel : 'ร้านจัดโต๊ะให้');
    $('booking-note-row').hidden = !draft.note;
    $('booking-note').textContent = draft.note || '—';
    $('booking-estimates').hidden = !list.length;
    $('booking-estimate-price').textContent = C.baht(list.reduce((s, x) => s + Number(x.price || 0), 0));
    $('booking-estimate-duration').textContent = C.minutes(minutes);
  }

  // ผู้จองจากบัญชี
  $('booking-name').textContent = window.SalonApi.currentUser()?.name || '—';
  window.SalonApi.api('/me').then((me) => {
    $('booking-name').textContent = me.customer_name;
    $('booking-phone').textContent = me.phone || '—';
    $('booking-email').textContent = me.email || '—';
  }).catch(() => {});

  C.load().then(async (cat) => {
    catalog = cat; render();
    if (draft.tableMode !== 'manual') return;
    // ชื่อโต๊ะที่ลูกค้าเห็น (display_name)
    try {
      const q = new URLSearchParams({ date: draft.date, time: draft.time, service_ids: draft.serviceIds.join(',') });
      const r = await window.SalonApi.api('/public/tables?' + q, { auth: false });
      const t = (r.tables || []).find((x) => x.table_number === draft.tableNumber);
      if (t) { tableLabel = t.display_name || t.table_number; render(); }
    } catch (_) { /* แสดงเลขโต๊ะแทน */ }
  }).catch(() => render());
  render();
  document.addEventListener('my88-languagechange', render);

  /** หลังส่งหรือยกเลิกแล้ว: หัวข้อบอกผล และไม่มีลิงก์ให้แก้รายการที่ส่งไปแล้ว */
  function finish(title, description, query) {
    document.querySelector('.summary-heading .section-copy').textContent = description;
    $('confirmation-title').textContent = title;
    $('confirmation-description').textContent = description;
    document.querySelectorAll('.booking-steps a, .summary-lines > a').forEach((a) => { a.hidden = true; });
    document.querySelectorAll('.booking-steps .step-separator').forEach((s) => { s.hidden = true; });
    history.replaceState(history.state, '', 'booking-summary.html' + query);
    history.scrollRestoration = 'manual'; // รีเฟรชแล้วหน้าสั้นลงมาก ตำแหน่งเดิมจะไปตกที่ท้ายเว็บ
    $('confirmation-title').tabIndex = -1; $('confirmation-title').focus({ preventScroll: true });
    $('confirmation-title').scrollIntoView({ block: 'center' });
  }
  function backToBooking(message) {
    error.replaceChildren(message + ' ');
    const link = document.createElement('a'); link.href = 'booking.html?edit=1#booking-seats'; link.textContent = 'กลับไปเลือกเวลาหรือโต๊ะใหม่';
    error.append(link);
    error.hidden = false;
  }
  confirmButton.addEventListener('click', async () => {
    confirmButton.disabled = true;
    error.hidden = true;
    try {
      booked = await window.SalonApi.api('/me/appointments', {
        method: 'POST',
        body: {
          service_ids: draft.serviceIds, staff_id: draft.staffId, note: draft.note || null,
          appointment_time: `${draft.date}T${draft.time}:00`,
          table_mode: draft.tableMode, table_number: draft.tableMode === 'manual' ? draft.tableNumber : null,
        },
      });
      try { sessionStorage.removeItem(DRAFT_KEY); } catch (_) { /* ignore */ }
      render();
      result.hidden = false;
      resultTitle.textContent = 'รอร้านยืนยัน';
      const link = document.createElement('a'); link.href = 'account.html#bookings'; link.textContent = 'ดูนัดของฉัน'; link.className = 'confirmation-primary confirmation-new';
      result.after(link);
      finish('ส่งคำขอจองแล้ว', 'ร้านจะยืนยันวันและเวลาให้อีกครั้ง ดูสถานะได้ที่ "การจองของฉัน"', '?booked=' + booked.appointment_id);
      reference.hidden = false;
      reference.textContent = 'เลขนัด #' + booked.appointment_id;
      $('confirmation-actions').hidden = true;
      cancelButton.hidden = false;
      $('confirmation-actions').after(cancelButton);
      $('start-new-booking').hidden = false;
    } catch (e) {
      if (['TABLE_TAKEN', 'NO_TABLE', 'TABLE_INCOMPATIBLE', 'STYLIST_BUSY', 'FULLY_BOOKED', 'DUPLICATE_APPOINTMENT', 'OUTSIDE_HOURS'].includes(e.code)) backToBooking(e.message);
      else { error.textContent = e.message || 'ส่งคำขอจองไม่สำเร็จ กรุณาลองอีกครั้ง'; error.hidden = false; }
      confirmButton.disabled = false;
    }
  });

  // ยกเลิก
  $('cancel-dialog-description').textContent = 'รายละเอียดการจองที่เลือกไว้จะถูกลบออก';
  cancelButton.addEventListener('click', () => {
    $('cancel-dialog-description').textContent = booked ? 'นัดนี้จะถูกยกเลิกและแจ้งไปที่ร้าน' : 'รายละเอียดการจองที่เลือกไว้จะถูกลบออก';
    $('cancel-dialog-error').hidden = true;
    dialog.showModal(); $('cancel-back').focus();
  });
  $('cancel-back').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => cancelButton.focus());
  $('cancel-confirm').addEventListener('click', async () => {
    const button = $('cancel-confirm'); button.disabled = true;
    try {
      if (booked) await window.SalonApi.api(`/me/appointments/${booked.appointment_id}/cancel`, { method: 'POST' });
      try { sessionStorage.removeItem(DRAFT_KEY); } catch (_) { /* ignore */ }
      dialog.close();
      $('confirmation-actions').hidden = true;
      cancelButton.hidden = true;
      result.hidden = true;
      document.querySelector('.booking-late-note').hidden = true;
      $('booking-preview').querySelector('a.confirmation-primary')?.remove();
      finish(booked ? 'ยกเลิกนัดแล้ว' : 'ยกเลิกรายการแล้ว', booked ? 'ร้านได้รับแจ้งการยกเลิกแล้ว' : 'ยังไม่ได้ส่งคำขอจองถึงร้าน', '');
      reference.hidden = true;
      $('start-new-booking').hidden = false;
    } catch (e) {
      $('cancel-dialog-error').textContent = e.message || 'ยกเลิกไม่สำเร็จ กรุณาลองอีกครั้ง';
      $('cancel-dialog-error').hidden = false;
    } finally { button.disabled = false; }
  });
})();
