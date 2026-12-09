/* บัตรของขวัญ — แพ็กเกจบริการจาก Voucher จริงของร้าน (GET /api/public/catalog: vouchers) แสดงอย่างเดียว ซื้อผ่านการติดต่อร้าน */
(() => {
  const C = window.SalonCatalog;
  const grid = document.getElementById('voucher-grid');
  if (!grid) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function card(v) {
    const a = el('article', 'restore-gift-card');
    a.append(el('h3', null, v.voucher_name));
    const options = el('ul', 'voucher-options');
    C.packageLines(v).forEach((line) => options.append(el('li', null, line)));
    const price = el('p', 'package-price');
    const save = C.savings(v);
    if (save > 0) price.append(el('s', 'package-regular', C.baht(v.regular_price)), document.createTextNode(' '));
    price.append(el('strong', null, C.baht(v.price)));
    a.append(options, price);
    if (save > 0) a.append(el('span', 'package-save', `ประหยัด ${C.baht(save)}`));
    const link = el('a', 'outline-button', 'เลือกแพ็กเกจ'); link.href = 'gift-packages.html?voucher=' + v.voucher_id;
    a.append(link);
    return a;
  }

  async function init() {
    grid.replaceChildren(el('p', 'catalog-loading', 'กำลังโหลดบัตรของขวัญ…'));
    try {
      const { vouchers } = await C.load();
      grid.replaceChildren(...vouchers.map(card));
      if (!vouchers.length) grid.append(el('p', 'catalog-loading', 'ยังไม่มีบัตรของขวัญในขณะนี้ สอบถามได้ทาง LINE'));
    } catch (error) {
      C.renderLoadError(grid, init, error);
    }
  }
  init();
})();
