/* บัญชีของฉัน — ข้อมูลจริงจาก GET /api/me (โหลดครั้งเดียว ใช้ร่วมกับ service-history.js ผ่าน window.SalonMe) */
(() => {
  if (!window.SalonApi.requireLogin()) { window.SalonMe = new Promise(() => {}); return; }
  const A = window.SalonApi;
  const $ = (id) => document.getElementById(id);
  const TZ = { timeZone: 'Asia/Bangkok' };
  const STATUS = { PENDING: 'รอร้านยืนยัน', CONFIRMED: 'ร้านยืนยันแล้ว', IN_SERVICE: 'กำลังรับบริการ', DONE: 'เสร็จแล้ว', CANCELLED: 'ยกเลิกแล้ว' };
  const node = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const baht = (n) => '฿' + Number(n || 0).toLocaleString('th-TH', { maximumFractionDigits: 2 });
  const day = (d) => new Date(d).toLocaleDateString('th-TH', { ...TZ, day: 'numeric', month: 'short', year: 'numeric' });

  let me = null;
  window.SalonMe = A.api('/me');

  // ---- ข้อมูลสมาชิก + แก้ไข ----
  function splitName(full) {
    const s = String(full || '').trim(), i = s.indexOf(' ');
    return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1).trim()];
  }
  function renderProfile() {
    const values = { 'profile-login': me.email, 'profile-name': me.customer_name, 'profile-nickname': me.nickname, 'profile-phone': me.phone, 'profile-line': me.line_id };
    Object.entries(values).forEach(([id, v]) => { $(id).textContent = v || '—'; });
    const welcome = document.querySelector('.account-welcome h1');
    if (welcome) welcome.textContent = 'ยินดีต้อนรับ คุณ' + (me.nickname || splitName(me.customer_name)[0]);
  }
  const editForm = $('profile-edit'), editToggle = $('profile-edit-toggle'), profileStatus = $('profile-status');
  function openEdit(open) {
    editForm.hidden = !open; editToggle.hidden = open;
    if (!open) return;
    const [first, last] = splitName(me.customer_name);
    $('edit-first').value = first; $('edit-last').value = last;
    $('edit-nickname').value = me.nickname || ''; $('edit-line').value = me.line_id || '';
    $('edit-first').focus();
  }
  editToggle.addEventListener('click', () => openEdit(true));
  $('profile-cancel').addEventListener('click', () => openEdit(false));
  editForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = editForm.querySelector('button[type=submit]');
    button.disabled = true; profileStatus.textContent = 'กำลังบันทึก…';
    try {
      // PUT /me เขียนทับ dob/address/allergies เสมอ → ส่งค่าปัจจุบันกลับไปเพื่อไม่ให้ถูกล้าง
      const saved = await A.api('/me', {
        method: 'PUT',
        body: {
          customer_name: ($('edit-first').value.trim() + ' ' + $('edit-last').value.trim()).trim(),
          dob: me.dob ? String(me.dob).slice(0, 10) : null, address: me.address ?? null, allergies: me.allergies ?? null,
          nickname: $('edit-nickname').value.trim() || null, line_id: $('edit-line').value.trim() || null,
        },
      });
      me = { ...me, ...saved };
      renderProfile(); openEdit(false);
      profileStatus.textContent = 'บันทึกข้อมูลแล้ว';
    } catch (e) {
      profileStatus.textContent = e.message || 'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง';
    } finally { button.disabled = false; }
  });
  $('logout-btn').addEventListener('click', () => A.logout());

  // ---- คำขอจองของฉัน ----
  const bookings = $('account-appointment');
  async function loadBookings() {
    bookings.replaceChildren(node('p', 'กำลังโหลดนัดหมาย…'));
    try {
      const rows = await A.api('/me/appointments');
      bookings.replaceChildren();
      if (!rows.length) {
        const link = node('a', 'จองบริการ'); link.href = 'booking.html';
        bookings.append(node('p', 'ยังไม่มีนัดหมาย'), link);
        return;
      }
      rows.forEach((a) => {
        const item = node('article', null, 'account-request-item');
        const when = new Date(a.appointment_time).toLocaleString('th-TH', { ...TZ, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' น.';
        item.append(node('strong', when));
        item.append(node('p', (a.services?.length ? a.services : [a.service_name || 'บริการ']).join(' · ')));
        item.append(node('p', 'ช่าง: ' + (a.staff_name || 'ไม่ระบุช่าง')));
        if (a.note) item.append(node('p', 'หมายเหตุ: ' + a.note));
        item.append(node('span', STATUS[a.status] || a.status, 'account-request-status status-' + String(a.status).toLowerCase()));
        if (a.status === 'PENDING' || a.status === 'CONFIRMED') {
          const cancel = node('button', 'ยกเลิกนัด', 'outline-button'); cancel.type = 'button';
          cancel.addEventListener('click', async () => {
            if (!confirm('ต้องการยกเลิกนัด ' + when + ' หรือไม่?')) return;
            cancel.disabled = true;
            try { await A.api(`/me/appointments/${a.appointment_id}/cancel`, { method: 'POST' }); await loadBookings(); }
            catch (e) { cancel.disabled = false; alert(e.message || 'ยกเลิกไม่สำเร็จ'); }
          });
          item.append(cancel);
        }
        bookings.append(item);
      });
    } catch (e) {
      bookings.replaceChildren(node('p', 'โหลดนัดหมายไม่สำเร็จ (' + e.message + ')'));
      const retry = node('button', 'ลองใหม่', 'outline-button'); retry.type = 'button'; retry.addEventListener('click', loadBookings);
      bookings.append(retry);
    }
  }

  // ---- คูปองของฉัน (Voucher ที่ยังใช้ได้) ----
  function renderVouchers() {
    const box = $('account-vouchers');
    box.replaceChildren();
    const usable = (me.vouchers || []).filter((v) => v.usable);
    if (!usable.length) {
      const link = node('a', 'ดูบัตรของขวัญ'); link.href = 'gift-voucher.html';
      box.append(node('p', 'ยังไม่มีบัตรของขวัญ'), link);
      return;
    }
    usable.forEach((v) => {
      const item = node('div', null, 'account-voucher-item');
      item.append(node('strong', v.voucher_name));
      item.append(node('p', v.option_selected === 'C' ? `เหลือ ${v.remaining_treatments} ครั้ง` : `เครดิตคงเหลือ ${baht(v.remaining_credit)}`));
      item.append(node('small', 'ใช้ได้ถึง ' + day(v.expired_at)));
      box.append(item);
    });
  }

  window.SalonMe.then((data) => { me = data; renderProfile(); renderVouchers(); })
    .catch((e) => { profileStatus.textContent = 'โหลดข้อมูลสมาชิกไม่สำเร็จ (' + e.message + ') กรุณารีเฟรชหน้า'; });
  loadBookings();
})();
