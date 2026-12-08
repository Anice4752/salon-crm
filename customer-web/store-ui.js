/* ร้านค้า — สินค้าขายปลีกจากระบบร้าน (ราคาขาย > 0) แสดงอย่างเดียว สอบถาม/ซื้อผ่าน LINE ของร้าน
 * รายการที่สนใจเก็บใน sessionStorage['salon.store.interests']
 */
(() => {
  const C = window.SalonCatalog;
  const $ = (id) => document.getElementById(id);
  const filterBox = document.querySelector('.store-filters'), grid = document.querySelector('.product-grid');
  const search = $('product-search'), empty = $('product-empty');
  const list = $('interest-list'), count = $('interest-count'), total = $('interest-total'), message = $('interest-message'), status = $('interest-status');
  const dialog = $('product-dialog'), dialogContent = $('product-dialog-content');
  if (!grid || !filterBox) return;
  const KEY = 'salon.store.interests';
  const products = new Map(); // product_id → { ...product, card }
  let category = 'all', selected = [], dialogTrigger = null;
  try { selected = (JSON.parse(sessionStorage.getItem(KEY) || '[]') || []).map(Number); } catch (_) { selected = []; }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const priceText = (p) => C.baht(p.price) + (p.unit ? ' / ' + p.unit : '');
  const categoryOf = (p) => p.category_name || 'สินค้าอื่น ๆ';

  function card(p) {
    const a = el('article', 'product-card'); a.dataset.category = categoryOf(p);
    const ph = el('div', 'product-placeholder', categoryOf(p)); ph.setAttribute('aria-hidden', 'true');
    const body = el('div'), header = el('header');
    header.append(el('h3', null, p.product_name), el('span', 'price', priceText(p)));
    body.append(el('p', 'restore-product-type', categoryOf(p)), header);
    const inquiry = el('a', 'product-inquiry', 'สอบถามสินค้า'); inquiry.href = 'https://lin.ee/8wBuZTO'; inquiry.target = '_blank'; inquiry.rel = 'noopener noreferrer';
    const details = el('button', 'outline-button product-detail-button', 'ดูรายละเอียด'); details.type = 'button';
    details.addEventListener('click', () => {
      dialogTrigger = details;
      dialogContent.replaceChildren(el('h2', null, p.product_name), el('p', null, 'หมวด: ' + categoryOf(p)), el('strong', null, priceText(p)));
      dialog.showModal();
    });
    const add = el('button', 'outline-button product-interest-button'); add.type = 'button'; add.dataset.interest = String(p.product_id);
    add.addEventListener('click', () => setSelection(p.product_id, !selected.includes(p.product_id)));
    body.append(inquiry, details, add);
    a.append(ph, body);
    return a;
  }

  function applyFilters() {
    const query = search.value.trim().toLocaleLowerCase('th'); let visible = 0;
    products.forEach((p) => {
      const text = (p.product_name + ' ' + categoryOf(p)).toLocaleLowerCase('th');
      p.card.hidden = (category !== 'all' && categoryOf(p) !== category) || !text.includes(query);
      if (!p.card.hidden) visible++;
    });
    empty.hidden = visible > 0 || !products.size;
    filterBox.querySelectorAll('[data-filter]').forEach((b) => { const on = b.dataset.filter === category; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
  }
  function render() {
    list.replaceChildren();
    const chosen = selected.map((id) => products.get(id)).filter(Boolean);
    chosen.forEach((p) => {
      const li = el('li'), remove = el('button', null, 'นำออก'); remove.type = 'button';
      remove.setAttribute('aria-label', 'นำ ' + p.product_name + ' ออก');
      remove.addEventListener('click', () => setSelection(p.product_id, false));
      li.append(el('span', null, p.product_name + ' · ' + priceText(p)), remove); list.append(li);
    });
    products.forEach((p) => { const b = p.card.querySelector('[data-interest]'); const on = selected.includes(p.product_id); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '✓ สนใจแล้ว' : 'เพิ่มรายการที่สนใจ'; });
    count.textContent = String(chosen.length); $('interest-empty').hidden = chosen.length > 0;
    total.textContent = chosen.length ? C.baht(chosen.reduce((sum, p) => sum + Number(p.price || 0), 0)) : '—';
    message.value = chosen.length ? 'สวัสดีค่ะ/ครับ สนใจสินค้า MY88 SALON\n' + chosen.map((p) => '- ' + p.product_name).join('\n') + '\nขอบคุณค่ะ/ครับ' : '';
    $('interest-copy').disabled = !chosen.length;
  }
  function setSelection(id, active) {
    selected = active ? [...new Set([...selected, id])] : selected.filter((x) => x !== id);
    try { sessionStorage.setItem(KEY, JSON.stringify(selected)); } catch (_) { /* รายการยังใช้ได้ในหน้านี้ */ }
    status.textContent = active ? 'เพิ่มรายการที่สนใจแล้ว' : 'นำสินค้าออกแล้ว';
    render();
  }

  dialog.querySelector('.product-dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialogTrigger?.focus());
  filterBox.addEventListener('click', (e) => { const b = e.target.closest('[data-filter]'); if (!b) return; category = b.dataset.filter; applyFilters(); });
  search.addEventListener('input', applyFilters);
  $('interest-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(message.value); status.textContent = 'คัดลอกแล้ว เปิด LINE และวางข้อความเพื่อสอบถาม'; }
    catch (_) { message.focus(); message.select(); status.textContent = 'คัดลอกอัตโนมัติไม่ได้ กรุณาคัดลอกข้อความที่เลือก'; }
  });

  async function init() {
    grid.replaceChildren(el('p', 'catalog-loading', 'กำลังโหลดสินค้า…'));
    try {
      const cat = await C.load();
      products.clear();
      const cards = cat.products.map((p) => { const c = card(p); products.set(p.product_id, { ...p, card: c }); return c; });
      grid.replaceChildren(...cards);
      const cats = [...new Set(cat.products.map(categoryOf))];
      filterBox.replaceChildren(...['all', ...cats].map((c) => {
        const b = el('button', null, c === 'all' ? 'ทั้งหมด' : c); b.type = 'button'; b.dataset.filter = c; b.setAttribute('aria-pressed', 'false'); return b;
      }));
      if (!cat.products.length) grid.append(el('p', 'catalog-loading', 'ยังไม่มีสินค้าวางขายในขณะนี้'));
      selected = selected.filter((id) => products.has(id));
      applyFilters(); render();
    } catch (error) {
      C.renderLoadError(grid, init, error);
    }
  }
  render();
  init();
})();
