/* หน้าสรุปการจอง — อ่าน draft จาก booking.html แล้วส่งคำขอจองจริง (POST /api/me/appointments) */
(() => {
  if (!window.SalonApi.requireLogin()) return;
  const C = window.SalonCatalog;
  const DRAFT_KEY = 'salon.booking.draft';
  const $ = (id) => document.getElementById(id);
  let draft = null;
  try { draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null'); } catch (_) { draft = null; }
  const hasDraft = Boolean(draft && Array.isArray(draft.service_ids) && draft.service_ids.length && draft.date && draft.time);
  $('booking-empty').hidden = hasDraft;
  $('booking-preview').hidden = !hasDraft;
  if (!hasDraft) return;

  const confirmButton = $('confirm-booking'), error = $('confirmation-error');
  const result = $('confirmation-result'), resultTitle = $('confirmation-result-title'), resultMessage = $('confirmation-result-message'), reference = $('confirmation-reference');
  const lang = () => (document.documentElement.lang === 'en' ? 'en-GB' : 'th-TH');
  let catalog = null;

  function render() {
    const byId = new Map((catalog?.services || []).map((s) => [s.service_id, s]));
    const list = draft.service_ids.map((id) => byId.get(id)).filter(Boolean);
    $('booking-service').textContent = list.length ? list.map((s) => s.service_name).join(' และ ') : '—';
    const stylist = (catalog?.stylists || []).find((s) => s.staff_id === draft.staff_id);
    $('booking-stylist').textContent = stylist ? stylist.staff_name : 'ไม่ระบุช่าง';
    $('booking-date').textContent = new Date(draft.date + 'T12:00:00').toLocaleDateString(lang(), { day: 'numeric', month: 'long', year: 'numeric' });
    $('booking-time').textContent = draft.time + (document.documentElement.lang === 'en' ? '' : ' น.');
    $('booking-note-row').hidden = !draft.note;
    $('booking-note').textContent = draft.note || '—';
    $('booking-estimates').hidden = !list.length;
    $('booking-estimate-price').textContent = C.baht(list.reduce((s, x) => s + Number(x.price || 0), 0));
    $('booking-estimate-duration').textContent = C.minutes(list.reduce((s, x) => s + Number(x.duration_minutes || 0), 0));
  }

  // ผู้จองจากบัญชี
  $('booking-name').textContent = window.SalonApi.currentUser()?.name || '—';
  window.SalonApi.api('/me').then((me) => {
    $('booking-name').textContent = me.customer_name;
    $('booking-email').textContent = me.email || me.phone || '—';
    if (!me.email) $('booking-email').previousElementSibling.textContent = 'เบอร์โทร';
  }).catch(() => {});

  C.load().then((cat) => { catalog = cat; render(); }).catch(() => render());
  render();
  document.addEventListener('my88-languagechange', render);

  confirmButton.addEventListener('click', async () => {
    confirmButton.disabled = true;
    error.hidden = true;
    try {
      const a = await window.SalonApi.api('/me/appointments', {
        method: 'POST',
        body: { service_ids: draft.service_ids, staff_id: draft.staff_id ?? null, note: draft.note || null, appointment_time: `${draft.date}T${draft.time}:00` },
      });
      try { sessionStorage.removeItem(DRAFT_KEY); } catch (_) { /* ignore */ }
      result.hidden = false;
      resultTitle.textContent = 'ส่งคำขอจองแล้ว รอร้านยืนยัน';
      resultMessage.replaceChildren();
      const link = document.createElement('a'); link.href = 'account.html#bookings'; link.textContent = 'ดูนัดของฉัน';
      resultMessage.append(link);
      reference.hidden = false;
      reference.textContent = 'เลขนัด #' + a.appointment_id;
      $('confirmation-actions').hidden = true;
      $('start-new-booking').hidden = false;
    } catch (e) {
      error.textContent = e.message || 'ส่งคำขอจองไม่สำเร็จ กรุณาลองอีกครั้ง';
      error.hidden = false;
      confirmButton.disabled = false;
    }
  });
})();
