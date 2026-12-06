import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../../lib/auth.jsx';
import { ErrorText, Field } from '../../components/ui.jsx';
import AuthShell from '../../components/AuthShell.jsx';

export default function CustomerLogin() {
  const { loginCustomer } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ phone: '', password: '' });
  const [err, setErr] = useState(null);
  const submit = async (e) => {
    e.preventDefault(); setErr(null);
    try { await loginCustomer(f.phone, f.password); nav('/c'); } catch (x) { setErr(x); }
  };
  return (
    <AuthShell badge="สำหรับสมาชิกร้าน" title="เข้าสู่ระบบสมาชิก" subtitle="ดูประวัติทำผม Voucher และจองคิว">
      <form onSubmit={submit} className="space-y-4">
        <Field label="เบอร์โทร"><input className="input" inputMode="tel" placeholder="08xxxxxxxx" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="รหัสผ่าน"><input className="input" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <ErrorText error={err} />
        <button className="btn-primary w-full py-3">เข้าสู่ระบบ</button>
        <div className="pt-2 text-center text-sm text-stone-500">ยังไม่เป็นสมาชิก? <Link className="text-brand-600 underline" to="/register">ลงทะเบียน</Link></div>
      </form>
    </AuthShell>
  );
}
