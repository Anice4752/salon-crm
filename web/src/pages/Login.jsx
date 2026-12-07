import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth.jsx';
import { ErrorText, Field } from '../components/ui.jsx';
import AuthShell from '../components/AuthShell.jsx';

export default function Login() {
  const { loginStaff } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ username: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { await loginStaff(f.username, f.password); nav('/tables'); } catch (x) { setErr(x); } finally { setBusy(false); }
  };

  return (
    <AuthShell badge="สำหรับผู้ดูแลและทีมงานร้าน" title="เข้าสู่ระบบ Dashboard" subtitle="ยินดีต้อนรับกลับ เข้าสู่ระบบเพื่อจัดการร้านของคุณ">
      <form onSubmit={submit} className="space-y-4">
        <Field label="ชื่อผู้ใช้"><input className="input" autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="กรอกชื่อผู้ใช้" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
        <Field label="รหัสผ่าน"><input className="input" type="password" autoComplete="current-password" placeholder="กรอกรหัสผ่าน" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <ErrorText error={err} />
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}</button>
        <div className="text-center text-sm"><button type="button" className="btn-link underline" aria-expanded={forgot} onClick={() => setForgot(!forgot)}>ลืมรหัสผ่าน?</button></div>
        {forgot && <div className="rounded-lg bg-stone-50 p-3 text-sm text-stone-600" role="status">ติดต่อเจ้าของร้านหรือผู้ดูแลระบบ (Admin) ให้ตั้งรหัสใหม่ที่เมนู <b>พนักงาน &amp; สิทธิ์</b> แล้วเข้าสู่ระบบด้วยรหัสใหม่</div>}
        <div className="pt-2 text-center text-sm text-stone-500">ลูกค้า? <Link className="text-brand-600 underline" to="/c/login">เข้าสู่ระบบสมาชิก</Link></div>
      </form>
    </AuthShell>
  );
}
