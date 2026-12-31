import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi, useBusy, useDraft } from '../../lib/hooks.js';
import { baht } from '../../lib/format.js';
import { ErrorText, Field, Modal, PageHeader, Spinner, useDialog, useToast } from '../../components/ui.jsx';

export default function Services() {
  const { data, error, reload } = useApi('/services?all=1');
  const cats = useApi('/service-categories');
  const [f, setF, dirty] = useDraft();
  const [err, setErr] = useState(null);
  const { ask, confirm } = useDialog();
  const toast = useToast();
  const [busy, run] = useBusy();
  const save = async () => {
    setErr(null);
    try { await api(f.service_id ? `/services/${f.service_id}` : '/services', { method: f.service_id ? 'PUT' : 'POST', body: { ...f, category_id: f.category_id ? Number(f.category_id) : null } }); setF(null); reload(); } catch (e) { setErr(e); }
  };
  // เลิกทำบริการ: ไม่ลบ (บิลและประวัติเก่ายังอยู่) — นัดและแพ็กเกจที่ขายไปแล้วยังใช้ที่ร้านได้
  const toggle = async (s) => {
    const stop = s.is_active;
    if (!(await confirm({ title: stop ? `เลิกทำ ${s.service_name}?` : `กลับมาทำ ${s.service_name}?`, message: stop ? 'จะไม่ขึ้นบนเว็บลูกค้าและในช่องเลือกบริการ ประวัติเก่ายังอยู่ นัดที่จองไว้แล้วและแพ็กเกจที่ลูกค้าซื้อไปแล้วยังใช้ได้ เปิดกลับได้ภายหลัง' : 'จะกลับมาให้ลูกค้าจองและเลือกได้อีกครั้ง', okText: stop ? 'เลิกทำ' : 'กลับมาทำ', cancelText: 'กลับ', danger: stop }))) return;
    try {
      const { affected } = await api(`/services/${s.service_id}`, { method: 'PATCH', body: { is_active: !stop } });
      const left = [affected.appointments && `นัดที่รออยู่ ${affected.appointments} คิว`, affected.packages && `แพ็กเกจของลูกค้า ${affected.packages} ใบ`].filter(Boolean);
      toast(stop && left.length ? `เลิกทำแล้ว — ยังมี${left.join(' และ')}ที่ใช้บริการนี้ แจ้งลูกค้าด้วย` : stop ? 'เลิกทำบริการแล้ว' : 'กลับมาทำบริการแล้ว', stop && left.length ? 'warning' : undefined);
      reload();
    } catch (e) { toast(e.message, 'error'); }
  };
  const addCat = async () => {
    const n = await ask({ title: 'เพิ่มหมวดบริการ', label: 'ชื่อหมวดบริการ', okText: 'เพิ่ม' });
    if (!n) return;
    try { await api('/service-categories', { method: 'POST', body: { category_name: n } }); cats.reload(); toast('เพิ่มหมวดแล้ว'); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <>
      <PageHeader title="บริการ & ราคา" actions={<><button className="btn-secondary" onClick={addCat}>+ หมวด</button><button className="btn-primary" onClick={() => setF({ service_name: '', category_id: '', price: '', duration_minutes: 60 })}>+ เพิ่มบริการ</button></>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="card overflow-x-auto p-0">
        <table className="table table-actions"><thead><tr><th scope="col">บริการ</th><th scope="col">หมวด</th><th scope="col" className="text-right">ราคา</th><th scope="col" className="text-right">เวลา (นาที)</th><th scope="col"><span className="sr-only">จัดการ</span></th></tr></thead>
          <tbody>{data?.map((s) => <tr key={s.service_id} className={s.is_active ? '' : 'text-stone-500'}><td className="font-medium">{s.service_name} {!s.is_active && <span className="badge bg-stone-200 text-stone-700">เลิกทำแล้ว</span>}</td><td>{s.category_name || '-'}</td><td className="text-right">{baht(s.price)}</td><td className="text-right">{s.duration_minutes}</td><td><button className="btn-link" onClick={() => setF({ ...s, category_id: s.category_id ? String(s.category_id) : '' })}>แก้ไข</button>{' '}<button className="btn-link" onClick={() => toggle(s)}>{s.is_active ? 'เลิกทำ' : 'กลับมาทำ'}</button></td></tr>)}</tbody></table>
      </div>
      <Modal open={Boolean(f)} title="บริการ" onClose={() => { setErr(null); setF(null); }} dirty={dirty}>
        {f && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
            <Field label="ชื่อบริการ"><input className="input" value={f.service_name} onChange={(e) => setF({ ...f, service_name: e.target.value })} /></Field>
            <Field label="หมวด"><select className="input" value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })}><option value="">-</option>{cats.data?.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}</select></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ราคา"><input className="input" type="number" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
              <Field label="เวลามาตรฐาน (นาที)"><input className="input" type="number" value={f.duration_minutes} onChange={(e) => setF({ ...f, duration_minutes: e.target.value })} /></Field>
            </div>
            <ErrorText error={err} />
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
          </form>
        )}
      </Modal>
    </>
  );
}
