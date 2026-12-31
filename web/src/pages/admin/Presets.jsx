import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi, useBusy, useDraft } from '../../lib/hooks.js';
import { baht, qty } from '../../lib/format.js';
import { ErrorText, Field, Modal, PageHeader, Spinner } from '../../components/ui.jsx';

/** FR-02: สร้าง Preset (สูตรบริการ) — เลือกสินค้าและปริมาณต่อการบริการ 1 ครั้ง */
export default function Presets() {
  const { data, error, reload } = useApi('/presets?all=1');
  const products = useApi('/products?all=1');
  const services = useApi('/services?all=1');
  const [f, setF, dirty] = useDraft();
  const [err, setErr] = useState(null);

  const edit = (p) => { setErr(null); setF(p ? { ...p, service_id: p.service_id ? String(p.service_id) : '', items: p.items.map((i) => ({ product_id: String(i.product_id), quantity_used: i.quantity_used })) } : { preset_name: '', service_id: '', description: '', is_active: true, items: [{ product_id: '', quantity_used: '' }] }); };
  const upd = (i, k, v) => setF({ ...f, items: f.items.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  const [busy, run] = useBusy();
  const save = async () => {
    setErr(null);
    const body = { preset_name: f.preset_name, service_id: f.service_id ? Number(f.service_id) : null, description: f.description, is_active: f.is_active,
      items: f.items.filter((i) => i.product_id).map((i) => ({ product_id: Number(i.product_id), quantity_used: Number(i.quantity_used) })) };
    try { await api(f.preset_id ? `/presets/${f.preset_id}` : '/presets', { method: f.preset_id ? 'PUT' : 'POST', body }); setF(null); reload(); } catch (e) { setErr(e); }
  };

  return (
    <>
      <PageHeader title="Preset สูตรบริการ" subtitle="เมื่อช่างเลือก Preset ระบบจะตัดสต๊อกทุกรายการตามปริมาณนี้อัตโนมัติ" actions={<button className="btn-primary" onClick={() => edit(null)}>+ สร้าง Preset</button>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="grid gap-3 md:grid-cols-2">
        {data?.map((p) => (
          <div key={p.preset_id} className={`card ${p.is_active ? '' : 'opacity-50'}`}>
            <div className="flex justify-between"><div><b>{p.preset_name}</b><div className="text-sm text-stone-500">{p.service_name || 'ไม่ผูกบริการ'}{p.service_active === false && ' (เลิกทำแล้ว)'} · {baht(p.service_price)}</div></div>
              <button className="btn-link" onClick={() => edit(p)}>แก้ไข</button></div>
            <table className="table mt-2"><tbody>{p.items.map((i) => <tr key={i.preset_item_id}><td>{i.product_name}</td><td className="text-right">{qty(i.quantity_used, i.unit)}</td></tr>)}</tbody></table>
            {!p.is_active && <div className="text-xs text-red-600">ปิดใช้งาน</div>}
          </div>
        ))}
      </div>
      <Modal open={Boolean(f)} title={f?.preset_id ? 'แก้ไข Preset' : 'สร้าง Preset'} onClose={() => setF(null)} dirty={dirty} wide>
        {f && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ชื่อ Preset"><input className="input" value={f.preset_name} onChange={(e) => setF({ ...f, preset_name: e.target.value })} placeholder="Preset A — ทำสีแฟชั่น" /></Field>
              <Field label="ผูกกับบริการ (ใช้ราคา)"><select className="input" value={f.service_id} onChange={(e) => setF({ ...f, service_id: e.target.value })}><option value="">-</option>{services.data?.filter((s) => s.is_active || String(s.service_id) === f.service_id).map((s) => <option key={s.service_id} value={s.service_id}>{s.service_name} ({baht(s.price)})</option>)}</select></Field>
            </div>
            <Field label="คำอธิบาย"><input className="input" value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
            <div className="font-medium">สินค้าในสูตร</div>
            {f.items.map((it, i) => {
              const p = products.data?.find((x) => String(x.product_id) === it.product_id);
              return (
                <div key={i} className="flex items-center gap-2">
                  <select aria-label={`สินค้าแถวที่ ${i + 1}`} className="input min-w-0 flex-1" value={it.product_id} onChange={(e) => upd(i, 'product_id', e.target.value)}><option value="">เลือกสินค้า</option>{products.data?.filter((x) => x.is_active || String(x.product_id) === it.product_id).map((x) => <option key={x.product_id} value={x.product_id}>{x.product_name} ({x.unit})</option>)}</select>
                  <input className="input w-24 shrink-0" type="number" step="0.01" aria-label={`ปริมาณแถวที่ ${i + 1}`} placeholder="ปริมาณ" value={it.quantity_used} onChange={(e) => upd(i, 'quantity_used', e.target.value)} />
                  <span className="w-10 shrink-0 text-sm text-stone-600">{p?.unit}</span>
                  <button type="button" aria-label={`ลบสินค้าแถวที่ ${i + 1}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-red-700 hover:bg-red-50" onClick={() => setF({ ...f, items: f.items.filter((_, j) => j !== i) })}>✕</button>
                </div>
              );
            })}
            <button type="button" className="btn-link underline" onClick={() => setF({ ...f, items: [...f.items, { product_id: '', quantity_used: '' }] })}>+ เพิ่มสินค้า</button>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> เปิดใช้งาน</label>
            <ErrorText error={err} />
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก Preset'}</button>
          </form>
        )}
      </Modal>
    </>
  );
}
