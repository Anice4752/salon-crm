(() => {
  const form = document.getElementById('registration-form');
  const steps = [...form.querySelectorAll('.registration-step')];
  const progress = document.getElementById('registration-progress');
  const back = document.getElementById('registration-back');
  const next = document.getElementById('registration-next');
  const submit = document.getElementById('registration-submit');
  const review = document.getElementById('registration-review');
  let current = 0;
  const day = form.elements.birthdayDay, month = form.elements.birthdayMonth, year = form.elements.birthdayYear;
  function validateBirthday() {
    day.setCustomValidity('');
    if (!day.value && !month.value && !year.value) return;
    // ระบบเก็บวันเกิดเป็นวันที่เต็ม (ใช้แจ้งวันเกิดลูกค้า) — กรอกช่องใดแล้วต้องครบทั้งสามช่อง
    if (!day.value || !month.value || !year.value) { day.setCustomValidity('กรุณากรอกวันเกิดให้ครบ วัน เดือน ปี ค.ศ.'); return; }
    const y = Number(year.value);
    const d = new Date(y, Number(month.value) - 1, Number(day.value));
    if (d.getFullYear() !== y || d.getMonth() !== Number(month.value) - 1 || d.getDate() !== Number(day.value) || d > new Date()) day.setCustomValidity('กรุณาตรวจสอบวันเดือนปีเกิดให้ถูกต้อง');
  }
  [day, month, year].forEach(input => input.addEventListener('input', validateBirthday));
  const allergy = [...form.querySelectorAll('input[name="serviceAllergy"]')];
  allergy.forEach(input => input.addEventListener('change', () => {
    if (!input.checked) return;
    const exclusive = ['ไม่เคยแพ้', 'ไม่เคยรับบริการ'];
    allergy.forEach(other => { if (other !== input && (exclusive.includes(input.value) || exclusive.includes(other.value))) other.checked = false; });
  }));
  function renderReview() {
    const data = new FormData(form);
    const fields = [
      ['ชื่อ', [data.get('firstName'), data.get('lastName')].filter(Boolean).join(' ')],
      ['ชื่อเล่น', data.get('nickname')],
      ['วันเกิด', [data.get('birthdayDay'), data.get('birthdayMonth'), data.get('birthdayYear')].filter(Boolean).join('/')],
      ['เบอร์โทรศัพท์', data.get('phone')],
      ['LINE ID', data.get('lineId')]
    ];
    const title = document.createElement('strong'); title.textContent = 'ตรวจสอบข้อมูลสำคัญ';
    const list = document.createElement('dl');
    fields.forEach(([label, value]) => { const row = document.createElement('div'); const dt = document.createElement('dt'); const dd = document.createElement('dd'); dt.textContent = label; dd.textContent = value || '—'; row.append(dt, dd); list.append(row); });
    review.replaceChildren(title, list);
  }
  function showStep(index) {
    current = index;
    steps.forEach((step, i) => { step.hidden = i !== index; });
    progress.querySelectorAll('[data-step-label]').forEach((label, i) => { label.classList.toggle('active', i === index); if (i === index) label.setAttribute('aria-current', 'step'); else label.removeAttribute('aria-current'); });
    back.hidden = index === 0; next.hidden = index === steps.length - 1; submit.hidden = index !== steps.length - 1;
    if (index === steps.length - 1) renderReview();
  }
  function showError(input) {
    let message = input.closest('.auth-field, .choice-group')?.querySelector('.registration-error');
    const parent = input.closest('.auth-field, .choice-group');
    if (!parent) { input.reportValidity(); return; }
    if (!message) { message = document.createElement('p'); message.className = 'registration-error'; message.setAttribute('role', 'alert'); parent.append(message); }
    const validity = input.validity;
    if (validity.customError) message.textContent = input.validationMessage;
    else if (validity.valueMissing) message.textContent = 'กรุณากรอกหรือเลือกข้อมูลในส่วนนี้';
    else if (validity.patternMismatch && input.name === 'phone') message.textContent = 'กรุณากรอกเบอร์โทรศัพท์เป็นตัวเลข 10 หลัก';
    else if (validity.tooShort) message.textContent = 'กรุณากรอกข้อมูลอย่างน้อย ' + input.minLength + ' ตัวอักษร';
    else if (validity.rangeUnderflow || validity.rangeOverflow || validity.badInput) message.textContent = 'กรุณากรอกตัวเลขให้อยู่ในช่วงที่กำหนด';
    else message.textContent = 'กรุณาตรวจสอบข้อมูลในช่องนี้';
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  }
  form.addEventListener('input', event => { if (event.target.name === 'password' || event.target.name === 'passwordConfirm') form.elements.passwordConfirm.setCustomValidity(''); const parent = event.target.closest('.auth-field, .choice-group'); if (parent) { parent.querySelector('.registration-error')?.remove(); parent.querySelectorAll('[aria-invalid]').forEach(input => input.removeAttribute('aria-invalid')); } });
  progress.hidden = false; showStep(0);
  next.addEventListener('click', () => {
    validateBirthday();
    const confirm=form.elements.passwordConfirm; confirm.setCustomValidity(confirm.value && confirm.value !== form.elements.password.value ? 'รหัสผ่านทั้งสองช่องไม่ตรงกัน' : '');
    const invalid = [...steps[current].querySelectorAll('input,select,textarea')].find(input => !input.checkValidity());
    if (invalid) { showError(invalid); return; }
    showStep(current + 1); progress.scrollIntoView({behavior:'smooth', block:'center'});
  });
  back.addEventListener('click', () => { showStep(current - 1); progress.scrollIntoView({behavior:'smooth', block:'center'}); });
  [['chemicalAllergy','chemical-details-wrap'], ['productAllergy','product-details-wrap']].forEach(([name, id]) => {
    const wrap = document.getElementById(id);
    const update = () => { wrap.hidden = form.querySelector(`input[name="${name}"]:checked`)?.value !== 'yes'; };
    form.querySelectorAll(`input[name="${name}"]`).forEach(input => input.addEventListener('change', update)); update();
  });
  // ---- ส่งข้อมูลสมัครสมาชิกเข้าระบบร้าน (POST /api/auth/customer/register) ----
  const status = document.getElementById('registration-status');
  const pad = (n) => String(n).padStart(2, '0');
  function payload() {
    const data = new FormData(form);
    const text = (name) => String(data.get(name) || '').trim();
    const occupation = text('occupation') === 'อื่น ๆ' ? (text('occupationOther') || 'อื่น ๆ') : text('occupation');
    return {
      customer_name: text('firstName') + ' ' + text('lastName'),
      phone: text('phone'),
      password: String(data.get('password') || ''),
      dob: year.value ? `${year.value}-${pad(month.value)}-${pad(day.value)}` : null,
      email: text('email'), nickname: text('nickname'), line_id: text('lineId'), facebook: text('facebook'),
      discovery_source: text('discovery'), referrer_name: text('referrer'), occupation, workplace: text('workplace'),
      address: text('address'), subdistrict: text('subdistrict'), district: text('district'), province: text('province'),
      media_consent: text('mediaConsent') || null,
      health: {
        chemical_allergy: text('chemicalAllergy') || null, chemical_details: text('chemicalDetails'),
        product_allergy: text('productAllergy') || null, product_details: text('productDetails'),
        service_allergies: data.getAll('serviceAllergy').map(String), conditions: text('health'),
      },
      pdpa_consent: true,
    };
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    validateBirthday();
    const confirm = form.elements.passwordConfirm;
    confirm.setCustomValidity(confirm.value !== form.elements.password.value ? 'รหัสผ่านทั้งสองช่องไม่ตรงกัน' : '');
    // ตรวจทุกช่องอีกครั้ง (กันกด Enter ข้ามขั้น) — ช่องที่ผิดอยู่ขั้นไหนให้กลับไปขั้นนั้น
    const invalid = [...form.querySelectorAll('input,select,textarea')].find((input) => !input.checkValidity());
    if (invalid) { const step = steps.findIndex((s) => s.contains(invalid)); if (step >= 0 && step !== current) showStep(step); showError(invalid); return; }
    submit.disabled = true;
    status.textContent = 'กำลังสมัครสมาชิก…';
    try {
      const session = await window.SalonApi.api('/auth/customer/register', { method: 'POST', auth: false, body: payload() });
      window.SalonApi.saveSession(session);
      location.href = window.SalonApi.safeNext(new URLSearchParams(location.search).get('next'));
    } catch (error) {
      status.textContent = error.message || 'สมัครสมาชิกไม่สำเร็จ กรุณาลองอีกครั้ง';
      submit.disabled = false;
    }
  });
})();
