/* ผลิตภัณฑ์ (ดีไซน์ showcase) — สินค้าขายปลีกจากระบบร้าน (GET /api/public/catalog: products) แสดงอย่างเดียว
 * ไม่มีตะกร้า/สั่งซื้อออนไลน์ — สอบถามและซื้อผ่าน LINE ของร้าน
 */
(() => {
  const C = window.SalonCatalog;
  const $ = (id) => document.getElementById(id);
  const grid = $('product-grid'), status = $('store-status'), empty = $('product-empty'), search = $('product-search');
  const filterBox = document.querySelector('.store-filters'), dialog = $('product-dialog'), details = $('product-dialog-content');
  if (!grid || !filterBox) return;
  const LINE = 'https://lin.ee/8wBuZTO';
  const node = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const categoryOf = (p) => p.category_name || 'สินค้าอื่น ๆ';
  const priceText = (p) => C.baht(p.price) + (p.unit ? ' / ' + p.unit : '');
  const OUT = 'สินค้าหมดชั่วคราว';
  let category = 'all', trigger = null;

  /** ยังไม่มีรูปสินค้าในระบบ => กรอบสีพร้อมตัวอักษรแรกของชื่อสินค้า */
  function frame(p) {
    const f = node('span', null, 'showcase-image is-placeholder'); f.setAttribute('aria-hidden', 'true');
    f.append(node('span', Array.from(p.product_name.trim())[0] || '', 'showcase-initial'));
    return f;
  }
  function lineLink(text) { const a = node('a', text, 'outline-button'); a.href = LINE; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
  function showDetail(p, button) {
    trigger = button;
    const copy = node('div', null, 'product-detail-copy');
    const heading = node('h2', p.product_name); heading.id = 'product-dialog-title'; heading.tabIndex = -1;
    copy.append(node('p', categoryOf(p), 'product-detail-type'), heading, node('strong', priceText(p), 'product-detail-price'), ...(p.in_stock === false ? [node('p', OUT, 'product-out')] : []),
      node('p', 'มีจำหน่ายที่ร้าน MY88 SALON สอบถามสินค้าและราคาล่าสุดได้ทาง LINE', 'product-detail-description'), lineLink('สอบถามทาง LINE'));
    const main = node('div', null, 'product-detail-main'); main.append(frame(p), copy);
    details.replaceChildren(main);
    dialog.showModal(); dialog.querySelector('.product-dialog-close').focus({ preventScroll: true });
  }
  function card(p) {
    const b = node('button', null, 'showcase-card'); b.type = 'button'; b.dataset.category = categoryOf(p);
    const body = node('span', null, 'showcase-card-copy');
    body.append(node('span', categoryOf(p), 'showcase-type'), node('strong', p.product_name, 'showcase-name'), node('span', priceText(p), 'showcase-price'), node('span', 'ดูรายละเอียด', 'showcase-detail'));
    if (p.in_stock === false) body.insertBefore(node('span', OUT, 'product-out'), body.lastChild);
    b.append(frame(p), body);
    b.setAttribute('aria-label', `${p.product_name} ${priceText(p)}${p.in_stock === false ? ' ' + OUT : ''} ดูรายละเอียด`);
    b.addEventListener('click', () => showDetail(p, b));
    return b;
  }
  function applyFilter() {
    const q = search.value.trim().toLocaleLowerCase('th'); let count = 0;
    grid.querySelectorAll('.showcase-card').forEach((c) => {
      const match = (category === 'all' || c.dataset.category === category) && c.textContent.toLocaleLowerCase('th').includes(q);
      c.hidden = !match; if (match) count++;
    });
    empty.hidden = count > 0 || !grid.querySelector('.showcase-card');
    filterBox.querySelectorAll('[data-filter]').forEach((b) => { const on = b.dataset.filter === category; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
  }

  filterBox.addEventListener('click', (e) => { const b = e.target.closest('[data-filter]'); if (!b) return; category = b.dataset.filter; applyFilter(); });
  search.addEventListener('input', applyFilter);
  dialog.querySelector('.product-dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => trigger?.focus({ preventScroll: true }));

  async function init() {
    status.textContent = 'กำลังโหลดผลิตภัณฑ์…';
    try {
      const cat = await C.load();
      grid.replaceChildren(...cat.products.map(card));
      const cats = [...new Set(cat.products.map(categoryOf))];
      filterBox.replaceChildren(...['all', ...cats].map((c) => {
        const b = node('button', c === 'all' ? 'ผลิตภัณฑ์ทั้งหมด' : c); b.type = 'button'; b.dataset.filter = c; return b;
      }));
      status.textContent = cat.products.length ? '' : 'ยังไม่มีผลิตภัณฑ์วางขายในขณะนี้ สอบถามได้ทาง LINE';
      applyFilter();
    } catch (error) {
      status.textContent = '';
      C.renderLoadError(grid, init, error);
    }
  }
  init();
})();
