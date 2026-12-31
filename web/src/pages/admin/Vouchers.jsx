// จัดการแพ็กเกจบริการ (Voucher): บริการ 1 อย่าง × จำนวนครั้ง, ราคา, อายุ (เดือน), คำอธิบาย
// เพิ่ม / แก้ไข / หยุดขาย-เปิดขาย / ลบ (ลบได้เฉพาะที่ยังไม่เคยขาย) · Voucher แบบเก่า (A/B/C) เปิดขายไม่ได้ ต้องแก้ไขให้เป็นแพ็กเกจก่อน
// เปลี่ยนแล้วเว็บลูกค้าเห็นภายใน 1 นาที; บัตรที่ขายไปแล้วไม่เปลี่ยนตาม
import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi, useBusy, useDraft } from '../../lib/hooks.js';
import { baht } from '../../lib/format.js';
import { ErrorText, Field, Modal, PageHeader, Spinner, useDialog, useToast } from '../../components/ui.jsx';
import { initVoucherForm, toVoucherBody } from '../../lib/voucher-form.js';
import { packageSavings } from '../../lib/packages.js';

export default function Vouchers() {
  const { data, error, reload } = useApi('/vouchers/all');
  const services = useApi('/services?all=1');
  const [f, setF, dirty] = useDraft(); // { id?, sold?, legacy?, ...form }
  const [err, setErr] = useState(null);
  const { confirm } = useDialog();
  const toast = useToast();
  const [busy, run] = useBusy();

  const set = (k, val) => setF((cur) => ({ ...cur, [k]: val }));
  const openNew = () => { setErr(null); setF(initVoucherForm()); };
  // Voucher แบบเก่าที่ขายแล้ว: แปลงทับไม่ได้ (บัตรเดิมจะเพี้ยน) จึงเปิดฟอร์มแพ็กเกจใหม่โดยตั้งชื่อตั้งต้นให้
  const openCopy = (v) => { setErr(null); setF({ ...initVoucherForm(), voucher_name: v.voucher_name }); };
  const openEdit = (v) => { setErr(null); setF({ ...initVoucherForm(v), id: v.voucher_id, sold: v.sold_count, legacy: v.legacy }); };

  const save = async () => {
    setErr(null);
    try {
      await api(f.id ? `/vouchers/${f.id}` : '/vouchers', { method: f.id ? 'PUT' : 'POST', body: toVoucherBody(f) });
      toast(f.id ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มแพ็กเกจแล้ว');
      setF(null); reload();
    } catch (e) { setErr(e); }
  };
  const toggle = async (v) => {
    const stop = v.is_active;
    const ok = await confirm({
      title: stop ? `หยุดขาย ${v.voucher_name}?` : `เปิดขาย ${v.voucher_name}?`,
      message: stop ? 'จะไม่แสดงบนเว็บลูกค้าและในรายการขาย บัตรที่ลูกค้าซื้อไปแล้วยังใช้ได้ตามปกติ เปิดขายคืนได้ภายหลัง' : 'จะกลับมาแสดงบนเว็บลูกค้าและขายได้อีกครั้ง',
      okText: stop ? 'หยุดขาย' : 'เปิดขาย', danger: stop,
    });
    if (!ok) return;
    try { await api(`/vouchers/${v.voucher_id}`, { method: 'PATCH', body: { is_active: !stop } }); toast(stop ? 'หยุดขายแล้ว' : 'เปิดขายแล้ว'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async (v) => {
    if (!(await confirm({ title: `ลบ ${v.voucher_name}?`, message: 'ลบถาวร กู้คืนไม่ได้', okText: 'ลบ', danger: true }))) return;
    try { await api(`/vouchers/${v.voucher_id}`, { method: 'DELETE' }); toast('ลบแล้ว'); reload(); } catch (e) { toast(e.message, 'error'); }
  };

  const num = (k, label, hint) => (
    <Field label={label} hint={hint}><input className="input" type="number" inputMode="numeric" min="1" step="1" value={f[k]} onChange={(e) => set(k, e.target.value)} /></Field>
  );
  const service = f && services.data?.find((s) => String(s.service_id) === f.service_id);
  const calc = f && packageSavings({ servicePrice: service?.price, uses: f.uses, price: f.price });

  return (
    <>
      <PageHeader title="Voucher (แพ็กเกจบริการ)" subtitle="แพ็กเกจละ 1 บริการ × จำนวนครั้ง · เปลี่ยนแล้วเว็บลูกค้าเห็นภายใน 1 นาที · บัตรที่ขายไปแล้วไม่เปลี่ยนตาม"
        actions={<button className="btn-primary" onClick={openNew}>+ เพิ่มแพ็กเกจ</button>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="card overflow-x-auto p-0">
        <table className="table table-actions">
          <thead><tr>
            <th scope="col">แพ็กเกจ</th><th scope="col">บริการ × ครั้ง</th><th scope="col" className="text-right">ราคา</th>
            <th scope="col" className="text-right">อายุ</th>
            <th scope="col" className="text-right">ขายแล้ว</th><th scope="col">สถานะ</th><th scope="col"><span className="sr-only">จัดการ</span></th>
          </tr></thead>
          <tbody>{data?.map((v) => (
            <tr key={v.voucher_id} className={v.is_active ? '' : 'text-stone-500'}>
              <td className="font-medium">
                {v.voucher_name}
                {v.description && <div className="text-xs font-normal text-stone-600">{v.description}</div>}
              </td>
              <td className="text-sm">{v.legacy ? <span className="badge bg-amber-100 text-amber-900">แบบเดิม (A/B/C)</span> : `${v.service_name} × ${v.uses} ครั้ง`}</td>
              <td className="text-right">
                {!v.legacy && Number(v.regular_price) > Number(v.price) && <div className="text-xs text-stone-500 line-through">{baht(v.regular_price)}</div>}
                {baht(v.price)}
              </td>
              <td className="text-right">{v.legacy ? `${v.validity_years} ปี` : `${v.validity_months} เดือน`}</td>
              <td className="text-right">{v.sold_count} ใบ</td>
              <td>{v.is_active ? <span className="badge bg-emerald-100 text-emerald-800">ขายอยู่</span> : <span className="badge bg-stone-200 text-stone-700">หยุดขาย</span>}</td>
              <td className="whitespace-nowrap">
                {v.legacy && v.sold_count > 0
                  ? <button className="btn-link" onClick={() => openCopy(v)}>สร้างแพ็กเกจใหม่จากนี้</button>
                  : <button className="btn-link" onClick={() => openEdit(v)}>{v.legacy ? 'แก้เป็นแพ็กเกจ' : 'แก้ไข'}</button>}{' '}
                {(!v.legacy || v.is_active) && <><button className="btn-link" onClick={() => toggle(v)}>{v.is_active ? 'หยุดขาย' : 'เปิดขาย'}</button>{' '}</>}
                {v.sold_count === 0 && <button className="btn-link text-red-700" onClick={() => remove(v)}>ลบ</button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <Modal open={Boolean(f)} title={f?.id ? 'แก้ไขแพ็กเกจ' : 'เพิ่มแพ็กเกจ'} onClose={() => setF(null)} dirty={dirty}>
        {f && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
            {f.id && f.sold > 0 && <p className="rounded bg-amber-50 p-2 text-sm text-amber-900">ขายไปแล้ว {f.sold} ใบ — จำนวนครั้ง ราคา และอายุ มีผลกับการขายครั้งต่อไปเท่านั้น (บัตรเดิมไม่เปลี่ยน) · ชื่อและคำอธิบายจะเปลี่ยนบนบัตรเดิมด้วย · เปลี่ยนบริการไม่ได้ ถ้าต้องการบริการอื่นให้สร้างแพ็กเกจใหม่</p>}
            {f.legacy && <p className="rounded bg-amber-50 p-2 text-sm text-amber-900">Voucher แบบเดิม — เลือกบริการและจำนวนครั้งเพื่อเปลี่ยนเป็นแพ็กเกจ</p>}
            <Field label="ชื่อแพ็กเกจ"><input className="input" value={f.voucher_name} maxLength={100} placeholder="เช่น แพ็กเกจตัดผม 6 เดือน" onChange={(e) => set('voucher_name', e.target.value)} /></Field>
            <Field label="บริการ">
              <select className="input" value={f.service_id} disabled={Boolean(f.id && f.sold > 0)} onChange={(e) => set('service_id', e.target.value)}>
                <option value="">— เลือกบริการ —</option>
                {services.data?.filter((s) => s.is_active || String(s.service_id) === f.service_id).map((s) => <option key={s.service_id} value={s.service_id}>{s.service_name} ({baht(s.price)})</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-3 gap-3">
              {num('uses', 'จำนวนครั้ง')}
              <Field label="ราคาขาย (บาท)"><input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={f.price} onChange={(e) => set('price', e.target.value)} /></Field>
              {num('validity_months', 'อายุ (เดือน)')}
            </div>
            {calc && (
              <p className={`rounded p-2 text-sm ${calc.savings > 0 ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`} role="status">
                ราคาปกติ {baht(calc.regular)} ({baht(service.price)} × {f.uses || 0} ครั้ง) ·{' '}
                {calc.savings > 0 ? `ลูกค้าประหยัด ${baht(calc.savings)}` : 'ราคาขายไม่ต่ำกว่าราคาปกติ ลูกค้าไม่ได้ประหยัด'}
              </p>
            )}
            <Field label="คำอธิบาย (ไม่บังคับ)" hint="แสดงให้ลูกค้าและพนักงานเห็น เช่น ใช้ได้เดือนละ 1 ครั้ง — ระบบไม่บังคับเงื่อนไขนี้">
              <input className="input" value={f.description} maxLength={200} onChange={(e) => set('description', e.target.value)} />
            </Field>
            <ErrorText error={err} />
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
          </form>
        )}
      </Modal>
    </>
  );
}
