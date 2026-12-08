/* ที่อยู่ระบบหลังบ้าน (Salon CRM API)
 * - เปิดในเครื่อง/วง LAN = ใช้ server ที่พอร์ต 4000 ของเครื่องเดียวกัน (npm run dev:server)
 * - เปิดบนโดเมนจริง = ใช้ PRODUCTION_API_URL (ใส่ตอน deploy = URL Render เดียวกับ VITE_API_URL ของเว็บพนักงาน)
 */
(() => {
  const PRODUCTION_API_URL = 'https://salon-crm-vre4.onrender.com';
  const host = location.hostname;
  const local = host === 'localhost' || host === '127.0.0.1' || /^10\./.test(host) || /^192\.168\./.test(host)
    || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  window.SALON_API_URL = local ? `http://${host}:4000` : PRODUCTION_API_URL.replace(/\/+$/, '');
})();
