/* เลือกบัตรของขวัญ 1 ใบ → สรุป + ข้อความสอบถาม + ติดต่อร้าน (ไม่มีการซื้อ/ชำระเงินออนไลน์) */
(() => {
  const C = window.SalonCatalog;
  const $ = (id) => document.getElementById(id);
  const box = document.querySelector('.gift-options'), summary = $('gift-summary-content'), price = $('gift-price'), contact = $('gift-contact');
  if (!box || !summary || !contact) return;
  const vouchers = new Map();
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function option(v) {
    const label = el('label', 'gift-option');
    const input = el('input'); input.type = 'radio'; input.name = 'gift-package'; input.value = String(v.voucher_id);
    const content = el('span', 'gift-option-content');
    const includes = el('span', 'gift-includes');
    C.voucherOptions(v).forEach((line) => includes.append(el('span', null, line)));
    const bottom = el('span', 'gift-option-bottom');
    bottom.append(el('strong', null, C.baht(v.price)), el('span', 'gift-choose-label', 'เลือกแพ็กเกจ'));
    content.append(el('span', 'gift-tag', 'GIFT VOUCHER'), el('span', 'gift-option-title', v.voucher_name),
      el('span', 'gift-option-description', `เลือกใช้สิทธิ์ได้ 1 แบบ · ใช้ได้ ${v.validity_years} ปี`), includes, bottom);
    label.append(input, content);
    return label;
  }

  function select(id) {
    const v = vouchers.get(id);
    if (!v) return;
    box.querySelectorAll('input[name="gift-package"]').forEach((r) => { r.checked = Number(r.value) === id; });
    const details = el('ul', 'voucher-options');
    C.voucherOptions(v).forEach((line) => details.append(el('li', null, line)));
    summary.replaceChildren(el('strong', 'gift-selected-name', v.voucher_name), details, el('p', 'gift-selected-details', `ใช้ได้ ${v.validity_years} ปี นับจากวันที่ซื้อ`));
    price.textContent = C.baht(v.price);
    $('gift-mobile-name').textContent = v.voucher_name;
    $('gift-mobile-price').textContent = C.baht(v.price);
    $('gift-mobile-bar').hidden = false;
    $('gift-message').value = `สวัสดีค่ะ/ครับ สนใจบัตรของขวัญ ${v.voucher_name} ราคา ${C.baht(v.price)} ขอบคุณค่ะ/ครับ`;
    $('gift-copy').disabled = false;
    contact.classList.remove('disabled');
    contact.removeAttribute('aria-disabled');
    contact.removeAttribute('tabindex');
  }

  $('gift-copy').addEventListener('click', async () => {
    const field = $('gift-message'), status = $('gift-copy-status');
    try { await navigator.clipboard.writeText(field.value); status.textContent = 'คัดลอกแล้ว กรุณาวางข้อความใน LINE และส่งถึงร้าน'; }
    catch (_) { field.focus(); field.select(); status.textContent = 'กรุณาคัดลอกข้อความที่เลือกด้วยตนเอง'; }
  });
  box.addEventListener('change', (e) => { const r = e.target.closest('input[name="gift-package"]'); if (r) select(Number(r.value)); });
  contact.addEventListener('click', (event) => { if (contact.getAttribute('aria-disabled') === 'true') event.preventDefault(); });

  const holder = el('div'); // ที่วางรายการ (หลัง legend) — display:contents ให้การ์ดยังจัดวางตามกริดเดิมของ fieldset
  holder.style.display = 'contents';
  box.append(holder);
  async function init() {
    holder.replaceChildren(el('p', 'catalog-loading', 'กำลังโหลดบัตรของขวัญ…'));
    try {
      const cat = await C.load();
      vouchers.clear(); cat.vouchers.forEach((v) => vouchers.set(v.voucher_id, v));
      holder.replaceChildren(...cat.vouchers.map(option));
      const want = Number(new URLSearchParams(location.search).get('voucher'));
      if (vouchers.has(want)) select(want);
    } catch (error) {
      C.renderLoadError(holder, init, error);
    }
  }
  init();
})();
