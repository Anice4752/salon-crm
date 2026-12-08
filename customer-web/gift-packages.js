/* Legacy mock catalog; verify with the salon before using as live pricing or terms. */
(() => {
  const packages = {
    cut: { name:'สไลด์และออกแบบซิลลูเอต', price:'฿2,500', details:'ปรึกษาทรงผม สระ ตัดแต่ง และจัดแต่งทรง' },
    color: { name:'ดัดผมสถาปัตยกรรมและออกแบบทรง', price:'฿4,800', details:'ปรึกษาสภาพผม ออกแบบลอน และแนะนำการดูแล' },
    ritual: { name:'ฟื้นฟูเส้นผมและดูแลหนังศีรษะ', price:'฿6,200', details:'ปรึกษาสภาพผม ดูแลหนังศีรษะ และทรีตเมนต์' }
  };
  const radios = [...document.querySelectorAll('input[name="gift-package"]')];
  const summary = document.getElementById('gift-summary-content');
  const price = document.getElementById('gift-price');
  const contact = document.getElementById('gift-contact');
  if (!summary || !contact) return;
  function select(key) {
    const item = packages[key];
    if (!item) return;
    radios.forEach(radio => { radio.checked = radio.value === key; });
    const name = document.createElement('strong'); name.className = 'gift-selected-name'; name.textContent = item.name;
    const details = document.createElement('p'); details.className = 'gift-selected-details'; details.textContent = item.details;
    summary.replaceChildren(name, details);
    price.textContent = item.price;
    document.getElementById('gift-mobile-name').textContent = item.name;
    document.getElementById('gift-mobile-price').textContent = item.price;
    document.getElementById('gift-mobile-bar').hidden = false;
    document.getElementById('gift-message').value = 'สวัสดีค่ะ/ครับ สนใจสอบถามบัตรของขวัญ ' + item.name + ' กรุณายืนยันราคาและเงื่อนไข ขอบคุณค่ะ/ครับ';
    document.getElementById('gift-copy').disabled = false;
    contact.classList.remove('disabled');
    contact.removeAttribute('aria-disabled');
    contact.removeAttribute('tabindex');
  }
  document.getElementById('gift-copy').addEventListener('click', async () => { const field=document.getElementById('gift-message'), status=document.getElementById('gift-copy-status'); try { await navigator.clipboard.writeText(field.value); status.textContent='คัดลอกแล้ว กรุณาวางข้อความใน LINE และส่งถึงร้าน'; } catch (_) { field.focus(); field.select(); status.textContent='กรุณาคัดลอกข้อความที่เลือกด้วยตนเอง'; } });
  radios.forEach(radio => radio.addEventListener('change', () => select(radio.value)));
  contact.addEventListener('click', event => { if (contact.getAttribute('aria-disabled') === 'true') event.preventDefault(); });
  const key = new URLSearchParams(location.search).get('package');
  if (key && packages[key]) select(key);
})();
