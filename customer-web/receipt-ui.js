/* Local request display, not a payment record. Replace with a verified receipt API response. */
(() => {
  if (new URLSearchParams(location.search).get('previewHistory')) return;
  let booking = {};
  try { booking = JSON.parse(sessionStorage.getItem('my88Booking') || '{}') || {}; } catch (error) {}
  const hasRequest = Boolean(booking.service && booking.date && booking.time);
  const empty = document.getElementById('receipt-empty');
  const paper = document.getElementById('receipt-paper');
  empty.hidden = hasRequest; paper.hidden = !hasRequest;
  document.getElementById('receipt-actions').hidden = !hasRequest;
  if (!hasRequest) return;
  const fields = { name: booking.name, email: booking.email, date: booking.date, time: booking.time, stylist: booking.stylist };
  Object.entries(fields).forEach(([key, value]) => { document.getElementById('receipt-' + key).textContent = value || '—'; });
  document.getElementById('receipt-stylist-row').hidden = !booking.stylistKey || booking.stylistKey === 'any' || !booking.stylist;
  const names = {cut:'สระผมและตัดผม',color:'ทำสีผม',perm:'ดัดวอลลุ่ม',straight:'ยืดผม',scalp:'ดูแลหนังศีรษะ',treatment:'ทรีตเมนต์บำรุงผม',gel:'ทาสีเจล','nail-extension':'ต่อเล็บ',spa:'สปาเท้า','hand-spa':'สปามือ',lash:'ลิฟขนตา',brow:'ลิฟคิ้ว',wax:'แว็กซ์ขน'};
  const catalog = window.MY88_BOOKING_CATALOG || {};
  const keys = Array.isArray(booking.serviceKeys) ? booking.serviceKeys : [];
  const complete = keys.length > 0 && keys.every(key => names[key] && catalog[key] && Number.isFinite(catalog[key].price));
  const sum = complete ? keys.reduce((n,key) => n + catalog[key].price, 0) : null;
  const showPrices = booking.estimateSource === 'display-catalog-v1' && Number.isFinite(booking.estimatePrice) && complete && sum === booking.estimatePrice;
  const items = complete ? keys.map(key => ({name:names[key], price:showPrices ? catalog[key].price : null})) : [{name:booking.service,price:null}];
  const tbody = document.getElementById('receipt-items');
  items.forEach(item => {
    const row=document.createElement('tr');
    [item.name, '1', item.price === null ? '—' : '฿' + item.price.toLocaleString('th-TH')].forEach(value => { const cell=document.createElement('td'); cell.textContent=value; row.append(cell); });
    tbody.append(row);
  });
  if (showPrices) {
    document.getElementById('receipt-total').textContent = '฿' + sum.toLocaleString('th-TH');
    document.getElementById('receipt-price-note').textContent = 'ราคาเป็นข้อมูลประกอบการออกแบบ ยังไม่ได้ยืนยันกับร้าน';
  }
  document.getElementById('receipt-print').addEventListener('click', () => window.print());
  document.getElementById('receipt-pdf').addEventListener('click', () => window.print());
})();
