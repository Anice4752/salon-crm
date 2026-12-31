import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi, useBusy, useDraft } from '../../lib/hooks.js';
import { baht, date, today } from '../../lib/format.js';
import { ErrorText, Field, Modal, PageHeader, Spinner, useDialog, useToast } from '../../components/ui.jsx';

const blank = () => ({ promo_name: '', discount_type: 'PERCENT', discount_value: '', min_spend: 0, start_date: today(), end_date: today() });

export default function Promotions() {
  const { data, error, reload } = useApi('/promotions');
  const [f, setF, dirty] = useDraft();
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const { confirm } = useDialog();
  const toast = useToast();
  const toggle = async (p) => {
    const stop = p.is_active;
    if (!(await confirm({ title: stop ? `หยุดโปรโมชัน ${p.promo_name}?` : `เปิดโปรโมชัน ${p.promo_name} ต่อ?`, message: stop ? 'จะเลือกใช้ตอนเช็คบิลไม่ได้และหายจากเว็บลูกค้า บิลที่ใช้ไปแล้วไม่เปลี่ยน' : 'ใช้ได้ในช่วงวันที่ที่ตั้งไว้เดิม', okText: stop ? 'หยุด' : 'เปิดต่อ', cancelText: 'กลับ', danger: stop }))) return;
    try { await api(`/promotions/${p.promo_id}`, { method: 'PATCH', body: { is_active: !stop } }); toast(stop ? 'หยุดโปรโมชันแล้ว' : 'เปิดโปรโมชันแล้ว'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const save = async () => {
    setErr(null);
    const body = { ...f, start_date: `${f.start_date}T00:00:00`, end_date: `${f.end_date}T23:59:59` };
    try {
      await api(f.promo_id ? `/promotions/${f.promo_id}` : '/promotions', { method: f.promo_id ? 'PUT' : 'POST', body });
      setF(null); reload();
    } catch (e) { setErr(e); }
  };
  return (
    <>
      <PageHeader title="โปรโมชัน" actions={<button className="btn-primary" onClick={() => setF(blank())}>+ สร้างโปรโมชัน</button>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="card overflow-x-auto p-0">
        <table className="table table-actions">
          <thead><tr><th scope="col">ชื่อ</th><th scope="col">ส่วนลด</th><th scope="col">ขั้นต่ำ</th><th scope="col">ช่วงเวลา</th><th scope="col">สถานะ</th><th scope="col"><span className="sr-only">จัดการ</span></th></tr></thead>
          <tbody>{data?.map((p) => (
            <tr key={p.promo_id}>
              <td className="font-medium">{p.promo_name}</td>
              <td>{p.discount_type === 'PERCENT' ? `${p.discount_value}%` : baht(p.discount_value)}</td>
              <td>{baht(p.min_spend)}</td><td>{date(`${p.start_date}T00:00:00`)} – {date(`${p.end_date}T00:00:00`)}</td>
              <td>{p.is_current ? <span className="badge bg-emerald-100 text-emerald-700">ใช้งานอยู่</span> : !p.is_active ? <span className="badge bg-stone-200 text-stone-700">หยุดแล้ว</span> : <span className="badge bg-stone-100">ไม่อยู่ในช่วง</span>}</td>
              <td><button className="btn-link" onClick={() => setF({ ...p, start_date: p.start_date.slice(0, 10), end_date: p.end_date.slice(0, 10) })}>แก้ไข</button>{' '}<button className="btn-link" onClick={() => toggle(p)}>{p.is_active ? 'หยุด' : 'เปิดต่อ'}</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <Modal open={Boolean(f)} title={f?.promo_id ? 'แก้ไขโปรโมชัน' : 'สร้างโปรโมชัน'} onClose={() => { setErr(null); setF(null); }} dirty={dirty}>
        {f && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
            <Field label="ชื่อโปรโมชัน" hint="ถ้าชื่อมีคำว่า “วันเกิด” ระบบจะเตือนตอนเช็คบิลเมื่อไม่ใช่เดือนเกิดของลูกค้า"><input className="input" value={f.promo_name} onChange={(e) => setF({ ...f, promo_name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ประเภท"><select className="input" value={f.discount_type} onChange={(e) => setF({ ...f, discount_type: e.target.value })}><option value="PERCENT">เปอร์เซ็นต์</option><option value="FIXED">จำนวนเงิน</option></select></Field>
              <Field label="ส่วนลด"><input className="input" type="number" value={f.discount_value} onChange={(e) => setF({ ...f, discount_value: e.target.value })} /></Field>
            </div>
            <Field label="ยอดขั้นต่ำ (บาท)"><input className="input" type="number" value={f.min_spend} onChange={(e) => setF({ ...f, min_spend: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="เริ่ม"><input className="input" type="date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} /></Field>
              <Field label="สิ้นสุด"><input className="input" type="date" value={f.end_date} onChange={(e) => setF({ ...f, end_date: e.target.value })} /></Field>
            </div>
            <ErrorText error={err} />
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
          </form>
        )}
      </Modal>
    </>
  );
}
