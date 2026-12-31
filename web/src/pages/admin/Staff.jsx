import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi, useBusy, useDraft } from '../../lib/hooks.js';
import { date, dateTime, ROLE_LABEL, time } from '../../lib/format.js';
import { ErrorText, Field, Modal, PageHeader, Spinner, useDialog } from '../../components/ui.jsx';

export default function StaffAdmin() {
  const { data, error, reload } = useApi('/staff');
  const [f, setF, dirty] = useDraft();
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const [busy, run] = useBusy();
  const { confirm } = useDialog();
  const save = async () => {
    setErr(null);
    const body = { staff_name: f.staff_name, phone: f.phone, role: f.role_name, is_active: f.is_active, line_user_id: f.line_user_id, username: f.username, unlock: f.unlock };
    if (f.password) body.password = f.password;
    try {
      // ปิดบัญชีช่างที่ยังมีคิว/โต๊ะค้าง: บอกก่อน จะได้ย้ายไปให้ช่างคนอื่น
      if (f.staff_id && !f.is_active && data?.find((s) => s.staff_id === f.staff_id)?.is_active) {
        const w = await api(`/staff/${f.staff_id}/waiting`);
        const list = [...w.sessions.map((s) => `กำลังบริการ โต๊ะ ${s.table_number || '-'} ${s.customer_name}`), ...w.appointments.map((a) => `นัด ${date(a.appointment_time)} ${time(a.appointment_time)} ${a.customer_name}`)];
        if (list.length && !(await confirm({ title: `${f.staff_name} ยังมีงานรออยู่ ${list.length} รายการ`, message: `${list.slice(0, 8).join(' · ')}${list.length > 8 ? ' · …' : ''} — ปิดบัญชีแล้วงานเหล่านี้ยังอยู่ ให้เปลี่ยนช่างที่หน้าคิวนัดหมาย/หน้าโต๊ะ`, okText: 'ปิดบัญชีเลย', cancelText: 'กลับไปย้ายงานก่อน', danger: true }))) return;
      } await api(f.staff_id ? `/staff/${f.staff_id}` : '/staff', { method: f.staff_id ? 'PUT' : 'POST', body }); setF(null); reload(); } catch (e) { setErr(e); }
  };
  return (
    <>
      <PageHeader title="พนักงาน & สิทธิ์" subtitle="Admin ⊇ Manager ⊇ Staff" actions={<button className="btn-primary" onClick={() => { setErr(null); setF({ staff_name: '', phone: '', role_name: 'staff', is_active: true, line_user_id: '', username: '', password: '' }); }}>+ เพิ่มพนักงาน</button>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="card overflow-x-auto p-0">
        <table className="table table-actions"><thead><tr><th scope="col">ชื่อ</th><th scope="col">ชื่อผู้ใช้</th><th scope="col">สิทธิ์</th><th scope="col">เข้าระบบล่าสุด</th><th scope="col">สถานะ</th><th scope="col"><span className="sr-only">จัดการ</span></th></tr></thead>
          <tbody>{data?.map((s) => (
            <tr key={s.staff_id}>
              <td className="font-medium">{s.staff_name}<div className="text-xs text-stone-600">{s.phone}</div></td><td>{s.username}</td><td>{ROLE_LABEL[s.role_name]}</td><td>{dateTime(s.last_login)}</td>
              <td>{!s.is_active ? <span className="badge bg-stone-100">ปิดใช้งาน</span> : s.is_locked ? <span className="badge bg-red-100 text-red-700">ถูกล็อก</span> : <span className="badge bg-emerald-100 text-emerald-700">ใช้งาน</span>}</td>
              <td><button className="btn-link" onClick={() => { setErr(null); setF({ ...s, password: '', line_user_id: s.line_user_id || '', phone: s.phone || '' }); }}>แก้ไข</button></td>
            </tr>
          ))}</tbody></table>
      </div>
      <Modal open={Boolean(f)} title={f?.staff_id ? 'แก้ไขพนักงาน' : 'เพิ่มพนักงาน'} onClose={() => setF(null)} dirty={dirty}>
        {f && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
            <Field label="ชื่อ"><input className="input" value={f.staff_name} onChange={set('staff_name')} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="เบอร์โทร"><input className="input" value={f.phone} onChange={set('phone')} /></Field>
              <Field label="สิทธิ์"><select className="input" value={f.role_name} onChange={set('role_name')}>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ชื่อผู้ใช้"><input className="input" autoComplete="off" value={f.username} onChange={set('username')} /></Field>
              <Field label={f.staff_id ? 'รหัสผ่านใหม่ (เว้นว่างได้)' : 'รหัสผ่าน (≥ 8 ตัว)'}><input className="input" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
            </div>
            <Field label="LINE userId (รับแจ้งเตือนสต๊อก/การจอง)" hint="ผู้ดูแลระบบได้ทุกเรื่อง ช่างได้เฉพาะการจองของตัวเอง — รหัสได้จาก webhook ของ LINE OA หลังเพิ่มเพื่อน"><input className="input" value={f.line_user_id} onChange={set('line_user_id')} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={set('is_active')} /> เปิดใช้งาน (ปิด = ยกเลิกการเข้าระบบทันที)</label>
            {f.is_locked && <label className="flex items-center gap-2 text-sm text-red-700"><input type="checkbox" checked={Boolean(f.unlock)} onChange={set('unlock')} /> ปลดล็อกบัญชี</label>}
            <ErrorText error={err} />
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
          </form>
        )}
      </Modal>
    </>
  );
}
