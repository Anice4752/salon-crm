import { useState } from 'react';
import { firstMissing } from '../../lib/missing.js';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../../lib/auth.jsx';
import { useBusy } from '../../lib/hooks.js';
import { ErrorText, Field, WhyDisabled } from '../../components/ui.jsx';
import AuthShell from '../../components/AuthShell.jsx';

/** FR-09: ลงทะเบียนลูกค้าเองผ่าน QR + ขอความยินยอมตาม PDPA (ข้อมูลแพ้สารเคมีเป็นข้อมูลสุขภาพ) */
export default function Register() {
  const { registerCustomer } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ customer_name: '', phone: '', password: '', dob: '', address: '', allergies: '', pdpa_consent: false });
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const [busy, run] = useBusy();
  const submit = async (e) => {
    e.preventDefault(); setErr(null);
    try { await registerCustomer({ ...f, dob: f.dob || null }); nav('/c'); } catch (x) { setErr(x); }
  };
  return (
    <AuthShell wide badge="สำหรับลูกค้าใหม่" title="ลงทะเบียนสมาชิก" subtitle="สมัครครั้งเดียว ดูประวัติและ Voucher ได้ตลอด">
      <form onSubmit={(e) => { e.preventDefault(); run(() => submit(e)); }} className="space-y-3">
        <Field label="ชื่อ-นามสกุล *"><input className="input" autoComplete="name" value={f.customer_name} onChange={set('customer_name')} required /></Field>
        <Field label="เบอร์โทร *"><input className="input" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} required /></Field>
        <Field label="ตั้งรหัสผ่าน * (อย่างน้อย 6 ตัว)"><input className="input" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} required /></Field>
        <Field label="วันเกิด"><input className="input" type="date" autoComplete="bday" value={f.dob} onChange={set('dob')} /></Field>
        <Field label="ที่อยู่"><textarea className="input" rows={2} autoComplete="street-address" value={f.address} onChange={set('address')} /></Field>
        <Field label="ประวัติแพ้สารเคมี / ข้อควรระวัง" hint="ถ้าไม่แพ้ ไม่ต้องกรอก · ถ้าแพ้ เช่น แพ้สีย้อมผม PPD, หนังศีรษะแพ้ง่าย — ช่างจะเห็นทุกครั้งก่อนให้บริการ">
          <textarea className="input" rows={3} value={f.allergies} onChange={set('allergies')} />
        </Field>
        <label className="flex items-start gap-2 rounded-lg border border-line bg-brand-50/60 p-3 text-sm">
          <input type="checkbox" className="mt-1" checked={f.pdpa_consent} onChange={set('pdpa_consent')} />
          <span>ข้าพเจ้ายินยอมให้ร้านเก็บและใช้ข้อมูลส่วนบุคคล รวมถึงข้อมูลการแพ้สารเคมีและรูปภาพก่อน/หลังทำผม เพื่อความปลอดภัยและการให้บริการเท่านั้น ตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA)</span>
        </label>
        <ErrorText error={err} />
        <div>
          <button className="btn-primary w-full" disabled={busy || !f.pdpa_consent}>{busy ? 'กำลังดำเนินการ…' : 'ลงทะเบียน'}</button>
          <WhyDisabled reason={firstMissing([[f.pdpa_consent, 'ติ๊กยินยอมให้เก็บข้อมูลก่อน จึงจะลงทะเบียนได้']])} />
        </div>
        <div className="text-center text-sm">เป็นสมาชิกแล้ว? <Link className="text-brand-600 underline" to="/c/login">เข้าสู่ระบบ</Link></div>
      </form>
    </AuthShell>
  );
}
