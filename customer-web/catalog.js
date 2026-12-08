/* ข้อมูลร้านจากระบบจริง (GET /api/public/catalog) — โหลดครั้งเดียวต่อหน้า
 * window.SalonCatalog: load, baht, minutes, renderLoadError, esc, voucherOptions
 */
(() => {
  let loading = null;

  function load() {
    if (!loading) loading = window.SalonApi.api('/public/catalog', { auth: false }).catch((e) => { loading = null; throw e; });
    return loading;
  }

  const baht = (n) => '฿' + Number(n || 0).toLocaleString('th-TH', { maximumFractionDigits: 2 });
  const minutes = (n) => `${Number(n || 0).toLocaleString('th-TH')} นาที`;
  /** กันข้อความจากฐานข้อมูลกลายเป็น HTML */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** สิทธิ์ 3 ตัวเลือกของ Voucher (ข้อมูลจริงจากตาราง vouchers) */
  function voucherOptions(v) {
    const times = Number(v.opt_c_treatments || 0).toLocaleString('th-TH', { maximumFractionDigits: 1 });
    return [
      `A: เครดิตบริการ ${baht(v.opt_a_credit)}`,
      `B: มูลค่ารวม ${baht(v.opt_b_total_value)} (รวมเครดิตสินค้า ${baht(v.opt_b_product_credit)})`,
      `C: ใช้บริการ ${times} ครั้ง (ฟรีบริการราคาสูงสุดในบิล)`,
    ];
  }

  /** แสดง "โหลดข้อมูลไม่สำเร็จ" + ปุ่มลองใหม่ แทนเนื้อหาใน container */
  function renderLoadError(container, retry, error) {
    if (!container) return;
    container.replaceChildren();
    const box = document.createElement('div');
    box.className = 'catalog-load-error';
    box.setAttribute('role', 'alert');
    const p = document.createElement('p');
    p.textContent = 'โหลดข้อมูลไม่สำเร็จ' + (error?.message ? ` (${error.message})` : '');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'outline-button';
    btn.textContent = 'ลองใหม่';
    btn.addEventListener('click', () => { loading = null; retry(); });
    box.append(p, btn);
    container.append(box);
  }

  window.SalonCatalog = Object.freeze({ load, baht, minutes, renderLoadError, esc, voucherOptions });
})();
