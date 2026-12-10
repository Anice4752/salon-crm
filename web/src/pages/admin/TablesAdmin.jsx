import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { dateTime } from '../../lib/format.js';
import { categoryText } from '../../lib/tables-health.js';
import { ErrorText, Field, Modal, PageHeader, Spinner, useDialog } from '../../components/ui.jsx';

/** โต๊ะบริการ: เลขโต๊ะ + ชื่อที่ลูกค้าเห็น + หมวดบริการที่รับได้ (ไม่ติ๊กเลย = รับทุกบริการ) */
export default function TablesAdmin() {
  const { data, error, reload } = useApi('/tables/all');
  const cats = useApi('/service-categories');
  const [no, setNo] = useState('');
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const [edit, setEdit] = useState(null);
  const [affected, setAffected] = useState(null);
  const add = async () => { setErr(null); try { await api('/tables', { method: 'POST', body: { table_number: no } }); setNo(''); reload(); } catch (e) { setErr(e); } };
  const { confirm } = useDialog();
  /** บันทึกการแก้โต๊ะ แล้วแสดงนัดที่ต้องย้ายโต๊ะ (ถ้ามี) */
  const save = async (tableNumber, body) => {
    const r = await api(`/tables/${tableNumber}`, { method: 'PUT', body });
    reload();
    if (r.affected?.length) setAffected({ table: tableNumber, list: r.affected });
  };
  const toggle = async (t) => {
    const ok = await confirm({ title: t.is_active ? `ปิดใช้งานโต๊ะ ${t.table_number}?` : `เปิดใช้งานโต๊ะ ${t.table_number}?`, message: t.is_active ? 'โต๊ะนี้จะไม่แสดงในหน้าสถานะโต๊ะ และลูกค้าจองโต๊ะนี้ไม่ได้ เปิดคืนได้ภายหลัง' : 'โต๊ะนี้จะกลับมาแสดงในหน้าสถานะโต๊ะ', okText: t.is_active ? 'ปิดใช้งาน' : 'เปิดใช้งาน', danger: t.is_active });
    if (!ok) return;
    try { await save(t.table_number, { is_active: !t.is_active }); } catch (e) { setErr(e); }
  };
  return (
    <>
      <PageHeader title="โต๊ะบริการ" subtitle="ตั้งชื่อโต๊ะที่ลูกค้าเห็นตอนจอง และเลือกว่าโต๊ะรับบริการหมวดไหน (ไม่เลือก = รับทุกบริการ)" />
      <form className="card mb-4 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); if (no) run(add); }}><input className="input" aria-label="เลขโต๊ะใหม่" placeholder="เช่น T07" value={no} onChange={(e) => setNo(e.target.value)} /><button type="submit" className="btn-primary shrink-0" disabled={busy || !no}>{busy ? 'กำลังบันทึก…' : 'เพิ่มโต๊ะ'}</button></form>
      <ErrorText error={err} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((t) => (
          <div key={t.table_number} className={`card ${t.is_active ? '' : 'border-dashed bg-stone-100 text-stone-600'}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xl font-bold">{t.table_number}</div>
                <div className="text-sm">{t.display_name || <span className="text-stone-600">ยังไม่ตั้งชื่อ</span>}</div>
                <div className="mt-1 text-xs text-stone-600">{categoryText(t.category_ids, cats.data || [])}</div>
              </div>
              <span className={`badge ${t.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 font-semibold'}`}>{t.is_active ? 'ใช้งาน' : 'ปิด'}</span>
            </div>
            <div className="mt-3 flex gap-2">
              <button className="btn-secondary" onClick={() => setEdit(t)} aria-label={`แก้ไขโต๊ะ ${t.table_number}`}>แก้ไข</button>
              <button className="btn-secondary" onClick={() => toggle(t)} aria-label={`${t.is_active ? 'ปิด' : 'เปิด'}ใช้งานโต๊ะ ${t.table_number}`}>{t.is_active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</button>
            </div>
          </div>
        ))}
      </div>
      {edit && <TableForm table={edit} cats={cats.data || []} onClose={() => setEdit(null)} onSave={async (body) => { await save(edit.table_number, body); setEdit(null); }} />}
      <Modal open={!!affected} title={`นัดที่ต้องย้ายโต๊ะ ${affected?.table || ''}`} onClose={() => setAffected(null)}>
        <p className="mb-3 text-sm text-stone-600">โต๊ะนี้ปิดหรือไม่รับบริการของนัดเหล่านี้แล้ว กรุณาเลือกโต๊ะใหม่ให้ในหน้าคิวนัด</p>
        <ul className="space-y-1 text-sm">
          {affected?.list.map((a) => <li key={a.appointment_id}>{dateTime(a.appointment_time)} — {a.customer_name}</li>)}
        </ul>
        <button className="btn-primary mt-4 w-full" onClick={() => setAffected(null)}>รับทราบ</button>
      </Modal>
    </>
  );
}

function TableForm({ table, cats, onClose, onSave }) {
  const [name, setName] = useState(table.display_name || '');
  const [ids, setIds] = useState(table.category_ids || []);
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const flip = (id) => setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  const start = table.category_ids || [];
  const dirty = name !== (table.display_name || '') || ids.length !== start.length || ids.some((x) => !start.includes(x));
  const submit = async () => {
    setErr(null);
    try { await onSave({ display_name: name.trim() || null, category_ids: ids.length ? ids : null }); } catch (e) { setErr(e); }
  };
  return (
    <Modal open title={`แก้ไขโต๊ะ ${table.table_number}`} onClose={onClose} dirty={dirty}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(submit); }}>
        <Field label="ชื่อที่ลูกค้าเห็น" hint="เช่น เตียงแว็กซ์ 1 — ว่างไว้ = แสดงเลขโต๊ะ"><input className="input" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <fieldset>
          <legend className="mb-1 text-sm font-medium">รับบริการหมวด</legend>
          <p className="mb-2 text-xs text-stone-600">{ids.length ? 'รับเฉพาะหมวดที่เลือก' : 'ไม่เลือก = รับทุกบริการ'}</p>
          <div className="grid grid-cols-2 gap-2">
            {cats.map((c) => (
              <label key={c.category_id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={ids.includes(c.category_id)} onChange={() => flip(c.category_id)} /> {c.category_name}
              </label>
            ))}
          </div>
        </fieldset>
        <ErrorText error={err} />
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
      </form>
    </Modal>
  );
}
