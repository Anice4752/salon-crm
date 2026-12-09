/* เลือกบัตรของขวัญ (ดีไซน์ commerce) — แพ็กเกจจาก Voucher จริงของร้าน
 * ไม่มีการชำระเงินหรือออกรหัสบัตรออนไลน์: ตรวจสอบแล้วได้ข้อความสำหรับส่งถึงร้านทาง LINE
 */
(() => {
  const C = window.SalonCatalog;
  const $ = (id) => document.getElementById(id);
  const form = $('gift-form'), box = $('gift-options');
  if (!form || !box) return;
  const LINE = 'https://lin.ee/8wBuZTO';
  const recipient = $('gift-recipient'), review = $('gift-review'), error = $('gift-error');
  const vouchers = new Map();
  const node = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const selected = () => vouchers.get(Number(form.elements.gift?.value));
  const forOther = () => form.elements.recipientType.value === 'other';

  function update() {
    const v = selected();
    $('gift-summary').textContent = v ? `${v.voucher_name} · ${C.baht(v.price)}` : 'เลือกบัตรเพื่อดูราคา';
    $('gift-recipient-wrap').hidden = !forOther();
    recipient.required = forOther();
    error.textContent = '';
  }
  function option(v) {
    const label = node('label'), input = document.createElement('input');
    input.type = 'radio'; input.name = 'gift'; input.value = String(v.voucher_id); input.required = true;
    label.append(input, document.createTextNode(` ${v.voucher_name} · ${C.baht(v.price)}`));
    const save = C.savings(v);
    label.append(node('small', C.packageLines(v).join(' · ') + (save > 0 ? ` · ประหยัด ${C.baht(save)}` : ''), 'gift-option-description'));
    return label;
  }
  function lineMessage(v) {
    const who = forOther() ? recipient.value.trim() : 'ตัวเอง';
    const wish = $('gift-message').value.trim();
    return `สวัสดีค่ะ/ครับ สนใจบัตรของขวัญ ${v.voucher_name} (${v.service_name} ${Number(v.uses)} ครั้ง อายุ ${Number(v.validity_months)} เดือน) ราคา ${C.baht(v.price)} สำหรับ${who}` + (wish ? `\nข้อความอวยพร: ${wish}` : '') + '\nขอบคุณค่ะ/ครับ';
  }

  form.addEventListener('change', update);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const v = selected(); if (!v) { error.textContent = 'กรุณาเลือกบัตรของขวัญ'; return; }
    const text = lineMessage(v);
    const message = node('textarea'); message.id = 'gift-line-message'; message.readOnly = true; message.rows = 4; message.value = text;
    const label = node('label', 'ข้อความสำหรับส่งถึงร้าน'); label.htmlFor = message.id;
    const copy = node('button', 'คัดลอกข้อความ', 'outline-button'); copy.type = 'button';
    const line = node('a', 'เปิด LINE ของร้าน', 'dark-pill'); line.href = LINE; line.target = '_blank'; line.rel = 'noopener noreferrer';
    const edit = node('button', 'แก้ไขข้อมูล', 'outline-button'); edit.type = 'button';
    const copyStatus = node('p', '', 'gift-copy-status'); copyStatus.setAttribute('role', 'status');
    const actions = node('div', null, 'commerce-actions'); actions.append(copy, line, edit);
    review.replaceChildren(node('h2', 'ตรวจสอบบัตรของขวัญ'), node('p', v.voucher_name), node('p', C.packageLines(v).join(' · ')), node('p', `ราคา ${C.baht(v.price)}`),
      node('p', 'สำหรับ ' + (forOther() ? recipient.value.trim() : 'ตัวฉันเอง')),
      node('p', 'คัดลอกข้อความแล้วส่งถึงร้านทาง LINE ร้านจะยืนยันรายละเอียดและวิธีชำระเงินให้'), label, message, actions, copyStatus);
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(text); copyStatus.textContent = 'คัดลอกแล้ว กรุณาวางข้อความใน LINE และส่งถึงร้าน'; }
      catch (_) { message.focus(); message.select(); copyStatus.textContent = 'กรุณาคัดลอกข้อความที่เลือกด้วยตนเอง'; }
    });
    edit.addEventListener('click', () => { review.hidden = true; form.hidden = false; form.querySelector('button[type=submit]').focus(); });
    form.hidden = true; review.hidden = false; review.querySelector('h2').tabIndex = -1; review.querySelector('h2').focus();
  });

  async function init() {
    [...box.children].forEach((c) => { if (c.tagName !== 'LEGEND') c.remove(); }); // โหลดใหม่ (ลองอีกครั้ง) เริ่มจากว่าง
    const loading = node('p', 'กำลังโหลดบัตรของขวัญ…', 'catalog-loading'); box.append(loading);
    try {
      const cat = await C.load();
      vouchers.clear(); cat.vouchers.forEach((v) => vouchers.set(v.voucher_id, v));
      loading.remove();
      box.append(...cat.vouchers.map(option));
      if (!cat.vouchers.length) box.append(node('p', 'ยังไม่มีบัตรของขวัญในขณะนี้ สอบถามได้ทาง LINE', 'catalog-loading'));
      const want = new URLSearchParams(location.search).get('voucher');
      const radio = [...box.querySelectorAll('input[name=gift]')].find((r) => r.value === want);
      if (radio) radio.checked = true;
      update();
    } catch (e) {
      loading.remove();
      const holder = node('div'); box.append(holder);
      C.renderLoadError(holder, init, e);
    }
  }
  update();
  init();
})();
