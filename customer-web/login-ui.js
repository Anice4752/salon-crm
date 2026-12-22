// เข้าสู่ระบบด้วยเบอร์โทรหรืออีเมล (POST /api/auth/customer/login)
(() => {
  const params = new URLSearchParams(location.search);
  const next = window.SalonApi.safeNext(params.get('next'));
  if (window.SalonApi.isLoggedIn()) { location.replace(next); return; }

  const form = document.getElementById('login-form');
  const status = document.getElementById('login-status');
  const button = form.querySelector('button[type=submit]');
  if (params.get('registered') === '1') status.textContent = 'สมัครสมาชิกแล้ว กรุณาเข้าสู่ระบบ';
  if (params.get('expired') === '1') status.textContent = 'หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบอีกครั้ง' + (/^booking/.test(next) ? ' รายการจองที่เลือกไว้ยังอยู่' : '');
  // สมัครใหม่แล้วกลับไปหน้าที่ตั้งใจไว้ (เช่น หน้าจอง)
  const register = document.getElementById('login-register-link');
  if (register && params.get('next')) register.href = 'register.html?next=' + encodeURIComponent(next);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'กำลังเข้าสู่ระบบ…';
    const typed = document.getElementById('login-identifier').value.trim();
    const identifier = typed.includes('@') ? typed : typed.replace(/[\s-]/g, ''); // 081-234-5678 ใช้ได้
    try {
      const session = await window.SalonApi.api('/auth/customer/login', {
        method: 'POST', auth: false,
        body: { identifier, password: document.getElementById('login-password').value },
      });
      window.SalonApi.saveSession(session);
      location.href = next;
    } catch (error) {
      status.textContent = error.message || 'ไม่สามารถเข้าสู่ระบบได้ กรุณาลองอีกครั้ง';
      button.disabled = false;
    }
  });
})();
