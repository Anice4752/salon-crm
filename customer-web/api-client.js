/* ตัวเรียก API ของ Salon CRM สำหรับเว็บลูกค้า (แทนบัญชีและข้อมูลในเบราว์เซอร์ของดีไซน์ต้นฉบับ)
 * window.SalonApi: api, saveSession, clearSession, currentUser, isLoggedIn, requireLogin, logout, safeNext
 * token เก็บใน localStorage['salon.customer.auth'] = { accessToken, refreshToken, user }
 */
(() => {
  const KEY = 'salon.customer.auth';
  let refreshing = null;

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { return null; }
  }
  function changed() { window.dispatchEvent(new Event('my88-sessionchange')); }

  function saveSession({ accessToken, refreshToken, user }) {
    localStorage.setItem(KEY, JSON.stringify({ accessToken, refreshToken, user }));
    changed();
  }
  function clearSession() {
    try { localStorage.removeItem(KEY); } catch (_) { /* ignore */ }
    changed();
  }
  const currentUser = () => read()?.user || null;
  const isLoggedIn = () => Boolean(read()?.accessToken);

  /** หน้าเดิม (ชื่อไฟล์ + query) สำหรับพากลับหลังล็อกอิน */
  function here() {
    const file = location.pathname.split('/').pop() || 'index.html';
    return file + location.search + location.hash;
  }
  /** รับเฉพาะหน้า .html ในเว็บนี้ (กันลิงก์ ?next= พาไปเว็บอื่น) */
  function safeNext(next) {
    if (typeof next !== 'string' || !next || next.includes('//') || next.includes(':') || next.includes('\\')) return 'account.html';
    return /^[\w-]+\.html([?#].*)?$/.test(next) ? next : 'account.html';
  }
  function toLogin(expired) {
    location.href = 'login.html?next=' + encodeURIComponent(here()) + (expired ? '&expired=1' : '');
  }

  function apiError(message, status, code) {
    const e = new Error(message);
    e.status = status; e.code = code;
    return e;
  }

  async function send(path, { method = 'GET', body, token } = {}) {
    if (!window.SALON_API_URL) throw apiError('ยังไม่ได้ตั้งค่าที่อยู่ระบบหลังบ้าน', 0, 'NO_API_URL');
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    let res;
    try {
      res = await fetch(`${window.SALON_API_URL}/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (_) {
      throw apiError('เชื่อมต่อระบบไม่ได้ ลองใหม่อีกครั้ง', 0, 'NETWORK');
    }
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) throw apiError(data?.error?.message || 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง', res.status, data?.error?.code);
    return data;
  }

  /** ขอ access token ใหม่ด้วย refresh token — หลายคำขอพร้อมกันใช้รอบเดียวกัน
   *  false = ล็อกอินหมดอายุจริง (401/403); เน็ตหลุดหรือเซิร์ฟเวอร์ยุ่ง = โยน error ต่อ ไม่ออกจากระบบ */
  function refresh() {
    if (!refreshing) {
      const s = read();
      refreshing = (s?.refreshToken
        ? send('/auth/refresh', { method: 'POST', body: { refreshToken: s.refreshToken } }).then((r) => { saveSession(r); return true; })
        : Promise.resolve(false))
        .catch((e) => { if (e.status === 401 || e.status === 403) return false; throw e; })
        .finally(() => { refreshing = null; });
    }
    return refreshing;
  }

  /** เรียก API; auth:false = ไม่แนบ token (ข้อมูลสาธารณะ / ล็อกอิน / สมัคร) */
  async function api(path, { method = 'GET', body, auth = true } = {}) {
    const token = auth ? read()?.accessToken : null;
    try {
      return await send(path, { method, body, token });
    } catch (e) {
      if (e.status !== 401 || !token) throw e;
      // แท็บอื่นต่ออายุให้แล้ว (refresh token ใช้ได้ครั้งเดียว) => ใช้ token ใหม่ของแท็บนั้น ไม่ต้องออกจากระบบ
      const renewedElsewhere = () => Boolean(read()?.accessToken) && read().accessToken !== token;
      if (renewedElsewhere() || await refresh() || renewedElsewhere()) return send(path, { method, body, token: read()?.accessToken });
      clearSession();
      toLogin(true); // หน้าล็อกอินบอกเหตุผลว่าหมดเวลา
      throw apiError('กรุณาเข้าสู่ระบบอีกครั้ง', 401, 'UNAUTHORIZED');
    }
  }

  function requireLogin() {
    if (isLoggedIn()) return true;
    toLogin();
    return false;
  }

  async function logout() {
    const s = read();
    if (s?.refreshToken) await send('/auth/logout', { method: 'POST', body: { refreshToken: s.refreshToken } }).catch(() => {});
    clearSession();
    location.href = 'index.html';
  }

  window.SalonApi = Object.freeze({ api, saveSession, clearSession, currentUser, isLoggedIn, requireLogin, logout, safeNext });

  // ปุ่ม "แสดงรหัสผ่าน" (ย้ายมาจากสคริปต์บัญชีของดีไซน์ต้นฉบับ)
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-password-toggle]');
    if (!button) return;
    const input = document.getElementById(button.dataset.passwordToggle);
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.textContent = show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน';
    button.setAttribute('aria-pressed', String(show));
  });
})();
