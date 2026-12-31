/* สมัครสมาชิก 3 ขั้น (ดีไซน์ใหม่): ข้อมูลส่วนตัว => ข้อมูลสุขภาพ (ตอบเท่าที่สะดวก) => ตรวจสอบและยืนยัน
 * ส่งเข้าระบบร้านจริง POST /api/auth/customer/register (ช่องตาม server lib/customer-fields.js)
 * - ขั้นสุดท้ายต้องติ๊กยอมรับข้อกำหนด/นโยบาย (pdpa_consent) และถ้าตอบข้อมูลสุขภาพ ต้องติ๊กยินยอมให้เก็บด้วย (health_consent)
 * - คำตอบสุขภาพอ่านด้วย health-form.js (ชุดคำถามเดียวกับหน้าบัญชี) — ข้ามได้ = ส่งคำตอบว่าง และไม่ถามความยินยอมข้อนี้
 * - ปุ่ม Back ของเครื่อง = ย้อนทีละขั้น (คำตอบยังอยู่) · ไม่เก็บคำตอบสุขภาพลงเครื่อง เพราะเป็นข้อมูลอ่อนไหว จึงเตือนก่อน Refresh/ออกจากหน้าแทน
 * - วันเกิด: ระบบเก็บเป็นวันที่เต็ม => กรอกช่องใดแล้วต้องครบ วัน เดือน ปี (พ.ศ. หรือ ค.ศ.)
 */
(() => {
  const form = document.getElementById('registration-form');
  if (!form) return;
  const H = window.MY88HealthForm;
  const steps = [...form.querySelectorAll('.registration-step')];
  const labels = [...form.querySelectorAll('[data-step-label]')];
  const back = document.getElementById('registration-back');
  const next = document.getElementById('registration-next');
  const submit = document.getElementById('registration-submit');
  const status = document.getElementById('registration-status');
  const review = document.getElementById('registration-review');
  const names = { firstName: 'ชื่อ', lastName: 'นามสกุล', nickname: 'ชื่อเล่น', phone: 'เบอร์โทรศัพท์', lineId: 'LINE ID', facebook: 'Facebook', email: 'อีเมล', discovery: 'รู้จักร้านจาก', referrer: 'ชื่อผู้แนะนำ', occupation: 'อาชีพ', occupationOther: 'อาชีพอื่น ๆ', workplace: 'สถานศึกษา / ที่ทำงาน', address: 'ที่อยู่', subdistrict: 'แขวง / ตำบล', district: 'เขต / อำเภอ', province: 'จังหวัด' };
  let step = 0;
  const val = (name) => String(new FormData(form).get(name) || '').trim();
  const pad = (n) => String(n).padStart(2, '0');
  const nextUrl = () => window.SalonApi.safeNext(new URLSearchParams(location.search).get('next'));
  if (window.SalonApi.isLoggedIn()) { location.replace(nextUrl()); return; }

  function updateConditional() {
    document.getElementById('referrer-wrap').hidden = val('discovery') !== 'มีคนแนะนำ';
    document.getElementById('occupation-other-wrap').hidden = val('occupation') !== 'อื่น ๆ';
    document.getElementById('chemical-details-wrap').hidden = val('chemicalAllergy') !== 'yes';
    document.getElementById('product-details-wrap').hidden = val('productAllergy') !== 'yes';
  }
  function showStep(index, focus = true) {
    step = index;
    steps.forEach((section, i) => {
      section.hidden = i !== index;
      labels[i].classList.toggle('active', i === index);
      if (i === index) labels[i].setAttribute('aria-current', 'step'); else labels[i].removeAttribute('aria-current');
    });
    back.hidden = index === 0; next.hidden = index === steps.length - 1; submit.hidden = index !== steps.length - 1;
    if (index === steps.length - 1) renderReview();
    status.textContent = '';
    if (focus) { const h = steps[index].querySelector('h2'); h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start' }); }
  }
  // ไปขั้นอื่นพร้อมบันทึกในประวัติเบราว์เซอร์: ไปหน้า = เพิ่มชั้น, ย้อน = ถอยประวัติกลับ (popstate เป็นคนแสดงขั้น)
  function goStep(index) {
    if (index > step) { history.pushState({ regStep: index }, ''); showStep(index); }
    else if (index < step) history.go(index - step);
  }
  window.addEventListener('popstate', () => {
    const index = history.state?.regStep;
    if (Number.isInteger(index) && steps[index] && index !== step) showStep(index);
  });
  let touched = false, done = false;
  window.addEventListener('beforeunload', (event) => { if (touched && !done) { event.preventDefault(); event.returnValue = ''; } });
  function message(input) {
    if (input.validity.customError) return input.validationMessage;
    if (input.validity.valueMissing) return input.type === 'checkbox' ? 'กรุณาติ๊กเพื่อยืนยัน' : 'กรุณากรอกข้อมูลในช่องนี้';
    if (input.validity.typeMismatch) return 'กรุณากรอกอีเมลให้ถูกต้อง';
    if (input.validity.patternMismatch) return 'กรุณากรอกหมายเลขโทรศัพท์เป็นตัวเลข 10 หลัก';
    if (input.validity.tooShort) return 'กรุณาใช้รหัสผ่านอย่างน้อย 8 ตัวอักษร';
    if (input.validity.rangeUnderflow || input.validity.rangeOverflow || input.validity.badInput) return 'กรุณาระบุวันที่ให้ถูกต้อง';
    return input.validationMessage || 'กรุณาตรวจสอบข้อมูล';
  }
  function clearError(input) {
    input.removeAttribute('aria-invalid');
    document.getElementById('error-' + input.name)?.remove();
    input.removeAttribute('aria-describedby');
  }
  function setError(input, text) {
    clearError(input); input.setAttribute('aria-invalid', 'true');
    const error = document.createElement('p'); error.className = 'registration-error'; error.id = 'error-' + input.name; error.textContent = text;
    (input.closest('.auth-field, fieldset, .consent-note') || input.parentElement).append(error);
    input.setAttribute('aria-describedby', error.id);
  }
  /** ปีเกิดกรอกได้ทั้ง พ.ศ. และ ค.ศ. (2400 ขึ้นไป = พ.ศ.) */
  const birthYear = () => { const y = Number(val('birthdayYear')); return !y ? '' : String(y >= 2400 ? y - 543 : y); };
  function birthdayError() {
    const d = val('birthdayDay'), m = val('birthdayMonth'), y = birthYear();
    if (!d && !m && !y) return '';
    if (!d || !m || !y) return 'กรุณากรอกวันเกิดให้ครบ วัน เดือน ปี';
    const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    if (date.getUTCFullYear() !== Number(y) || date.getUTCMonth() !== Number(m) - 1 || date.getUTCDate() !== Number(d) || date > new Date()) return 'กรุณาตรวจสอบวันเดือนปีเกิดให้ถูกต้อง';
    return '';
  }
  function validate(index) {
    const section = steps[index]; let first = null;
    section.querySelectorAll('input, select, textarea').forEach((input) => clearError(input));
    const password = form.elements.password, confirmation = form.elements.passwordConfirm;
    for (const input of [form.elements.firstName, form.elements.lastName]) input.setCustomValidity(input.value && !input.value.trim() ? 'กรุณากรอกข้อมูลในช่องนี้' : '');
    password.setCustomValidity(password.value && password.value.length < 8 ? 'กรุณาใช้รหัสผ่านอย่างน้อย 8 ตัวอักษร' : '');
    confirmation.setCustomValidity(confirmation.value && confirmation.value !== password.value ? 'รหัสผ่านไม่ตรงกัน' : '');
    form.elements.birthdayDay.setCustomValidity(birthdayError());
    const radios = new Set();
    for (const input of section.querySelectorAll('input, select, textarea')) {
      if (input.closest('[hidden]')) continue;
      if (input.type === 'radio') { if (radios.has(input.name)) continue; radios.add(input.name); }
      if (!input.checkValidity()) { setError(input, message(input)); if (!first) first = input; }
    }
    if (first) { first.focus(); return false; }
    return true;
  }
  function addGroup(title, fields, editStep) {
    const section = document.createElement('section'), head = document.createElement('div'), h = document.createElement('h3'), edit = document.createElement('button'), dl = document.createElement('dl');
    head.className = 'review-heading'; h.textContent = title; edit.type = 'button'; edit.className = 'review-edit'; edit.textContent = 'แก้ไขข้อมูล';
    edit.setAttribute('aria-label', 'แก้ไข' + title); edit.addEventListener('click', () => goStep(editStep));
    head.append(h, edit); section.append(head);
    fields.forEach(([label, value]) => { const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = label; dd.textContent = value || 'ไม่ได้ระบุ'; row.append(dt, dd); dl.append(row); });
    section.append(dl); review.append(section);
  }
  function renderReview() {
    review.replaceChildren();
    const birthday = [val('birthdayDay'), val('birthdayMonth'), val('birthdayYear')].filter(Boolean).join('/');
    addGroup('ข้อมูลส่วนตัวและบัญชี', [['ชื่อ', val('firstName')], ['นามสกุล', val('lastName')], ['ชื่อเล่น', val('nickname')], ['วันเกิด', birthday],
      ...['phone', 'lineId', 'facebook', 'email'].map((k) => [names[k], val(k)]), ['รหัสผ่าน', '••••••••']], 0);
    addGroup('ข้อมูลเพิ่มเติมและที่อยู่', ['discovery', 'referrer', 'occupation', 'occupationOther', 'workplace', 'address', 'subdistrict', 'district', 'province']
      .filter((k) => !(k === 'referrer' && val('discovery') !== 'มีคนแนะนำ') && !(k === 'occupationOther' && val('occupation') !== 'อื่น ๆ')).map((k) => [names[k], val(k)]), 0);
    const rows = H.answerRows(H.read(form));
    // ไม่ได้ตอบข้อมูลสุขภาพ: ซ่อนช่องยินยอม (validate ข้ามช่องที่ซ่อน) และล้างติ๊กเดิม
    const consent = form.elements.healthConsent;
    consent.closest('label').hidden = !rows.length;
    if (!rows.length) { consent.checked = false; clearError(consent); }
    addGroup('ข้อมูลสุขภาพ', rows.length ? rows : [['ข้อมูลสุขภาพ', 'ไม่ได้ระบุ']], 1);
  }
  // เบอร์ที่วางมาแบบมีขีด/เว้นวรรค/+66/เลขไทย => จัดให้เป็นตัวเลข 10 หลักก่อนตรวจ
  const phoneBox = form.elements.phone;
  phoneBox.addEventListener('change', () => {
    phoneBox.value = phoneBox.value.replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50)).replace(/[^\d+]/g, '').replace(/^(?:\+66|66(?=\d{8,9}$))0?/, '0');
  });
  function payload() {
    const occupation = val('occupation') === 'อื่น ๆ' ? (val('occupationOther') || 'อื่น ๆ') : val('occupation');
    const opt = (v) => v || null;
    return {
      customer_name: `${val('firstName')} ${val('lastName')}`.trim(),
      phone: val('phone'),
      password: String(new FormData(form).get('password') || ''),
      dob: birthYear() ? `${birthYear()}-${pad(val('birthdayMonth'))}-${pad(val('birthdayDay'))}` : null,
      email: opt(val('email')), nickname: opt(val('nickname')), line_id: opt(val('lineId')), facebook: opt(val('facebook')),
      discovery_source: opt(val('discovery')), referrer_name: val('discovery') === 'มีคนแนะนำ' ? opt(val('referrer')) : null,
      occupation: opt(occupation), workplace: opt(val('workplace')),
      address: opt(val('address')), subdistrict: opt(val('subdistrict')), district: opt(val('district')), province: opt(val('province')),
      media_consent: opt(val('mediaConsent')),
      health: H.read(form),
      pdpa_consent: form.elements.consent.checked,
      health_consent: form.elements.healthConsent.checked,
    };
  }

  form.addEventListener('change', (event) => {
    const input = event.target;
    if (input.name === 'serviceAllergy' && input.checked) {
      const exclusive = input.hasAttribute('data-exclusive');
      form.querySelectorAll('[name="serviceAllergy"]').forEach((other) => { if (other !== input && (exclusive || other.hasAttribute('data-exclusive'))) other.checked = false; });
    }
    updateConditional();
    if (input.name) clearError(input);
  });
  form.addEventListener('input', (event) => { touched = true; if (event.target.name) clearError(event.target); });
  next.addEventListener('click', () => { if (validate(step)) goStep(step + 1); });
  back.addEventListener('click', () => goStep(step - 1));
  document.getElementById('registration-skip-health').addEventListener('click', () => {
    steps[1].querySelectorAll('input,textarea').forEach((input) => { if (input.type === 'radio' || input.type === 'checkbox') input.checked = false; else input.value = ''; });
    updateConditional(); goStep(2);
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    // ตรวจทุกขั้นอีกครั้ง (กัน Enter ข้ามขั้น) — ขั้นที่ผิดจะถูกเปิดขึ้นมา
    const last = steps.length - 1;
    if (step !== last) { next.click(); return; } // Enter ก่อนถึงขั้นสุดท้าย = ปุ่ม "ถัดไป"
    for (let i = 0; i < steps.length; i++) {
      showStep(i, false);
      if (validate(i)) continue;
      if (i < last) { history.go(i - last); } // ให้ประวัติตรงกับขั้นที่เปิดอยู่
      return;
    }
    submit.disabled = true; status.textContent = 'กำลังสมัครสมาชิก…';
    try {
      const session = await window.SalonApi.api('/auth/customer/register', { method: 'POST', auth: false, body: payload() });
      window.SalonApi.saveSession(session);
      done = true;
      location.href = nextUrl();
    } catch (error) {
      status.textContent = error.message || 'สมัครสมาชิกไม่สำเร็จ กรุณาลองอีกครั้ง';
      submit.disabled = false;
    }
  });
  history.scrollRestoration = 'manual'; // เบราว์เซอร์คืนตำแหน่งเลื่อนเดิมหลัง Back ทำให้ไปโผล่ท้ายฟอร์ม
  history.replaceState({ regStep: 0 }, '');
  updateConditional(); showStep(0, false);
})();
