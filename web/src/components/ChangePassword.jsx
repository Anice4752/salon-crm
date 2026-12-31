import { useState } from 'react';
import { api, authStore } from '../lib/api.js';
import { useBusy } from '../lib/hooks.js';
import { firstMissing } from '../lib/missing.js';
import { ErrorText, Field, Modal, useToast, WhyDisabled } from './ui.jsx';

const EMPTY = { oldPassword: '', newPassword: '', again: '' };

/** พนักงานเปลี่ยนรหัสผ่านของตัวเอง — เครื่องนี้ใช้ต่อได้เลย เครื่องอื่นที่ล็อกอินค้างไว้จะหลุด */
export default function ChangePassword({ open, onClose }) {
  const [f, setF] = useState(EMPTY);
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const toast = useToast();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const close = () => { setF(EMPTY); setErr(null); onClose(); };
  const save = async () => {
    setErr(null);
    try {
      const { accessToken, refreshToken, user } = await api('/auth/staff/change-password', { method: 'POST', body: { oldPassword: f.oldPassword, newPassword: f.newPassword } });
      authStore.set({ accessToken, refreshToken, user });
      toast('เปลี่ยนรหัสผ่านแล้ว เครื่องอื่นที่ล็อกอินค้างไว้ต้องเข้าสู่ระบบใหม่'); close();
    } catch (e) { setErr(e); }
  };
  const why = firstMissing([[f.oldPassword, 'ใส่รหัสผ่านเดิม'], [f.newPassword.length >= 8, 'รหัสผ่านใหม่อย่างน้อย 8 ตัวอักษร'], [f.newPassword === f.again, 'รหัสผ่านใหม่สองช่องไม่ตรงกัน']]);
  return (
    <Modal open={open} title="เปลี่ยนรหัสผ่านของฉัน" onClose={close} dirty={Boolean(f.oldPassword || f.newPassword)}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!why) run(save); }}>
        <Field label="รหัสผ่านเดิม"><input className="input" type="password" autoComplete="current-password" value={f.oldPassword} onChange={set('oldPassword')} /></Field>
        <Field label="รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)"><input className="input" type="password" autoComplete="new-password" value={f.newPassword} onChange={set('newPassword')} /></Field>
        <Field label="รหัสผ่านใหม่อีกครั้ง"><input className="input" type="password" autoComplete="new-password" value={f.again} onChange={set('again')} /></Field>
        <ErrorText error={err} />
        <div><button type="submit" className="btn-primary w-full" disabled={busy || Boolean(why)}>{busy ? 'กำลังบันทึก…' : 'เปลี่ยนรหัสผ่าน'}</button><WhyDisabled reason={why} /></div>
      </form>
    </Modal>
  );
}
