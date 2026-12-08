/* ข้อมูลร้านจากระบบจริง (GET /api/public/catalog) — โหลดครั้งเดียวต่อหน้า
 * window.SalonCatalog: load, baht, minutes, renderLoadError, esc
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

  window.SalonCatalog = Object.freeze({ load, baht, minutes, renderLoadError, esc });
})();
