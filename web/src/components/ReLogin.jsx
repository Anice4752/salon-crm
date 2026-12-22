import { useEffect, useState } from 'react';
import { api, authStore, isSessionExpired, netStatus } from '../lib/api.js';
import { useBusy } from '../lib/hooks.js';
import { leaveGuard } from '../lib/leave-guard.js';
import { ErrorText, Field, Modal } from './ui.jsx';

/** ล็อกอินหมดอายุ: ถามรหัสใหม่ทับหน้าเดิม ฟอร์มที่กรอกค้างไว้ยังอยู่ — ล็อกอินเป็นคนอื่น = เริ่มที่หน้าโต๊ะ (ไม่ส่งฟอร์มของคนเดิม) */
export default function ReLogin() {
  const [open, setOpen] = useState(isSessionExpired());
  const [f, setF] = useState({ username: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  useEffect(() => {
    const sync = () => { setOpen(isSessionExpired()); if (!isSessionExpired()) { setF({ username: '', password: '' }); setErr(null); } };
    window.addEventListener('session-expired', sync);
    window.addEventListener('auth-changed', sync);
    return () => { window.removeEventListener('session-expired', sync); window.removeEventListener('auth-changed', sync); };
  }, []);

  const name = authStore.get()?.user?.name;
  const save = async () => {
    setErr(null);
    try {
      const before = authStore.get()?.user?.sub;
      const next = await api('/auth/staff/login', { method: 'POST', body: f });
      const other = next.user.sub !== before;
      if (other) leaveGuard().release(); // ไม่ให้คำถาม "ออกโดยไม่บันทึก" ของคนเดิมขวางการไปหน้าโต๊ะ
      authStore.set(next);
      if (other) { window.location.assign('/tables'); return; }
      netStatus.dispatchEvent(new CustomEvent('change', { detail: { online: true } })); // ให้หน้าที่เปิดอยู่โหลดข้อมูลใหม่
    } catch (e) { setErr(e); }
  };
  return (
    <Modal open={open} required title="หมดเวลาเข้าสู่ระบบ">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
        <p className="text-sm text-stone-600">{name ? `${name} — ` : ''}กรุณาเข้าสู่ระบบใหม่เพื่อทำงานต่อ ข้อมูลที่กรอกค้างไว้ในหน้านี้ยังอยู่ครบ</p>
        <Field label="ชื่อผู้ใช้"><input className="input" autoComplete="username" autoCapitalize="none" spellCheck={false} value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
        <Field label="รหัสผ่าน"><input className="input" type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <ErrorText error={err} />
        <button type="submit" className="btn-primary w-full" disabled={busy || !f.username || !f.password}>{busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบและทำต่อ'}</button>
        <button type="button" className="btn-link w-full underline" onClick={() => authStore.set(null)}>ออกจากระบบ (ทิ้งข้อมูลที่กรอกค้าง)</button>
      </form>
    </Modal>
  );
}
