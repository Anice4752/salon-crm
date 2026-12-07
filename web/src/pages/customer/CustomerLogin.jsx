import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../../lib/auth.jsx';
import { useBusy } from '../../lib/hooks.js';
import { ErrorText, Field } from '../../components/ui.jsx';
import AuthShell from '../../components/AuthShell.jsx';

export default function CustomerLogin() {
  const { loginCustomer } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ phone: '', password: '' });
  const [err, setErr] = useState(null);
  const [forgot, setForgot] = useState(false);
  const [busy, run] = useBusy();
  const submit = async (e) => {
    e.preventDefault(); setErr(null);
    try { await loginCustomer(f.phone, f.password); nav('/c'); } catch (x) { setErr(x); }
  };
  return (
    <AuthShell badge="สำหรับสมาชิกร้าน" title="เข้าสู่ระบบสมาชิก" subtitle="ดูประวัติทำผม Voucher และจองคิว">
      <form onSubmit={(e) => { e.preventDefault(); run(() => submit(e)); }} className="space-y-4">
        <Field label="เบอร์โทร"><input className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="08xxxxxxxx" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="รหัสผ่าน"><input className="input" type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <ErrorText error={err} />
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'กำลังดำเนินการ…' : 'เข้าสู่ระบบ'}</button>
        <div className="text-center text-sm"><button type="button" className="btn-link underline" aria-expanded={forgot} onClick={() => setForgot(!forgot)}>ลืมรหัสผ่าน?</button></div>
        {forgot && <div className="rounded-lg bg-stone-50 p-3 text-sm text-stone-600" role="status">แจ้งพนักงานที่ร้าน (หรือโทรหาร้าน) พร้อมเบอร์โทรที่สมัครไว้ พนักงานจะตั้งรหัสผ่านใหม่ให้ แล้วเข้าสู่ระบบด้วยรหัสนั้นได้ทันที</div>}
        <div className="pt-2 text-center text-sm text-stone-500">ยังไม่เป็นสมาชิก? <Link className="text-brand-600 underline" to="/register">ลงทะเบียน</Link></div>
      </form>
    </AuthShell>
  );
}
