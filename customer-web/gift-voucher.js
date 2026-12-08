/* บัตรของขวัญ — Package of Service จาก Voucher จริงของร้าน (แสดงอย่างเดียว ซื้อผ่านการติดต่อร้าน) */
(() => {
  const C = window.SalonCatalog;
  const grid = document.getElementById('voucher-grid');
  if (!grid) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function card(v, featured) {
    const a = el('article', 'restore-gift-card' + (featured ? ' featured' : ''));
    a.append(el('p', 'section-mark', featured ? 'RECOMMENDED' : 'GIFT VOUCHER'), el('h3', null, v.voucher_name));
    const options = el('ul', 'voucher-options');
    C.voucherOptions(v).forEach((line) => options.append(el('li', null, line)));
    a.append(options, el('p', null, `ใช้ได้ ${v.validity_years} ปี`), el('strong', null, C.baht(v.price)));
    const link = el('a', 'outline-button', 'เลือกแพ็กเกจ'); link.href = 'gift-packages.html?voucher=' + v.voucher_id;
    a.append(link);
    return a;
  }

  async function init() {
    grid.replaceChildren(el('p', 'catalog-loading', 'กำลังโหลดบัตรของขวัญ…'));
    try {
      const { vouchers } = await C.load();
      const middle = Math.floor((vouchers.length - 1) / 2);
      grid.replaceChildren(...vouchers.map((v, i) => card(v, vouchers.length > 2 && i === middle)));
    } catch (error) {
      C.renderLoadError(grid, init, error);
    }
  }
  init();
})();
