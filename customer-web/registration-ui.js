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
    if (!day.value || !month.value) { day.setCustomValidity('กรุณาระบุทั้งวันและเดือนเกิด หรือเว้นว่างทั้งหมด'); return; }
    const y = year.value ? Number(year.value) : 2000;
    const d = new Date(y, Number(month.value) - 1, Number(day.value));
    if (d.getFullYear() !== y || d.getMonth() !== Number(month.value) - 1 || d.getDate() !== Number(day.value) || (year.value && d > new Date())) day.setCustomValidity('กรุณาตรวจสอบวันเดือนปีเกิดให้ถูกต้อง');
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
    const confirm=form.elements.passwordConfirm; confirm.setCustomValidity(confirm.value && confirm.value !== form.elements.password.value ? 'รหัสผ่านไม่ตรงกัน' : '');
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
})();
