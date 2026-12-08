// จัดการ Voucher (บัตรของขวัญ): เพิ่ม / แก้ไข / หยุดขาย-เปิดขาย / ลบ (ลบได้เฉพาะที่ยังไม่เคยขาย)
// เปลี่ยนแล้วเว็บลูกค้าเห็นภายใน 1 นาที; บัตรที่ขายไปแล้วไม่เปลี่ยนตาม
import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { baht } from '../../lib/format.js';
import { ErrorText, Field, Modal, PageHeader, Spinner, useDialog, useToast } from '../../components/ui.jsx';

const EMPTY = { voucher_name: '', price: '', opt_a_credit: '', opt_b_product_credit: '', opt_b_total_value: '', opt_c_treatments: '0', validity_years: '1' };
const NUM = ['price', 'opt_a_credit', 'opt_b_product_credit', 'opt_b_total_value', 'opt_c_treatments', 'validity_years'];
const toForm = (v) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, k === 'voucher_name' ? v[k] : String(Number(v[k]))]));

export default function Vouchers() {
  const { data, error, reload } = useApi('/vouchers/all');
  const [f, setF] = useState(null); // { id?, ...form, autoTotal }
  const [err, setErr] = useState(null);
  const { confirm } = useDialog();
  const toast = useToast();
  const [busy, run] = useBusy();

  // B "มูลค่ารวม" = ราคา + เครดิตสินค้า (ใส่ให้อัตโนมัติจนกว่าจะแก้ช่องนี้เอง)
  const set = (k, val) => setF((cur) => {
    const next = { ...cur, [k]: val };
    if (k === 'opt_b_total_value') next.autoTotal = false;
    if (next.autoTotal && (k === 'price' || k === 'opt_b_product_credit') && next.price !== '' && next.opt_b_product_credit !== '') {
      next.opt_b_total_value = String(Number(next.price) + Number(next.opt_b_product_credit));
    }
    return next;
  });
  const openNew = () => { setErr(null); setF({ ...EMPTY, autoTotal: true }); };
  const openEdit = (v) => { setErr(null); setF({ ...toForm(v), id: v.voucher_id, sold: v.sold_count, autoTotal: false }); };

  const save = async () => {
    setErr(null);
    const body = { voucher_name: f.voucher_name, ...Object.fromEntries(NUM.map((k) => [k, f[k] === '' ? undefined : Number(f[k])])) };
    try {
      await api(f.id ? `/vouchers/${f.id}` : '/vouchers', { method: f.id ? 'PUT' : 'POST', body });
      toast(f.id ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่ม Voucher แล้ว');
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

  const num = (k, label, step = '1', hint) => (
    <Field label={label} hint={hint}><input className="input" type="number" inputMode="decimal" min="0" step={step} value={f[k]} onChange={(e) => set(k, e.target.value)} /></Field>
  );

  return (
    <>
      <PageHeader title="Voucher (บัตรของขวัญ)" subtitle="เปลี่ยนแล้วเว็บลูกค้าเห็นภายใน 1 นาที · บัตรที่ขายไปแล้วไม่เปลี่ยนตาม"
        actions={<button className="btn-primary" onClick={openNew}>+ เพิ่ม Voucher</button>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="card overflow-x-auto p-0">
        <table className="table table-actions">
          <thead><tr>
            <th scope="col">Voucher</th><th scope="col" className="text-right">ราคา</th>
            <th scope="col">สิทธิ์ A / B / C</th><th scope="col" className="text-right">อายุ</th>
            <th scope="col" className="text-right">ขายแล้ว</th><th scope="col">สถานะ</th><th scope="col"><span className="sr-only">จัดการ</span></th>
          </tr></thead>
          <tbody>{data?.map((v) => (
            <tr key={v.voucher_id} className={v.is_active ? '' : 'text-stone-500'}>
              <td className="font-medium">{v.voucher_name}</td>
              <td className="text-right">{baht(v.price)}</td>
              <td className="text-sm">A: เครดิต {baht(v.opt_a_credit)}<br />B: รวม {baht(v.opt_b_total_value)} (สินค้า {baht(v.opt_b_product_credit)})<br />C: {Number(v.opt_c_treatments)} ครั้ง</td>
              <td className="text-right">{v.validity_years} ปี</td>
              <td className="text-right">{v.sold_count} ใบ</td>
              <td>{v.is_active ? <span className="badge bg-emerald-100 text-emerald-800">ขายอยู่</span> : <span className="badge bg-stone-200 text-stone-700">หยุดขาย</span>}</td>
              <td className="whitespace-nowrap">
                <button className="btn-link" onClick={() => openEdit(v)}>แก้ไข</button>{' '}
                <button className="btn-link" onClick={() => toggle(v)}>{v.is_active ? 'หยุดขาย' : 'เปิดขาย'}</button>{' '}
                {v.sold_count === 0 && <button className="btn-link text-red-700" onClick={() => remove(v)}>ลบ</button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <Modal open={Boolean(f)} title={f?.id ? 'แก้ไข Voucher' : 'เพิ่ม Voucher'} onClose={() => setF(null)}>
        {f && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
            {f.id && f.sold > 0 && <p className="rounded bg-amber-50 p-2 text-sm text-amber-900">ขายไปแล้ว {f.sold} ใบ — การแก้ไขมีผลกับการขายครั้งต่อไปเท่านั้น บัตรเดิมของลูกค้าไม่เปลี่ยน</p>}
            <Field label="ชื่อ Voucher"><input className="input" value={f.voucher_name} maxLength={100} placeholder="เช่น Voucher 5,000" onChange={(e) => set('voucher_name', e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-3">
              {num('price', 'ราคาขาย (บาท)', '0.01')}
              {num('validity_years', 'อายุ (ปี)', '1')}
            </div>
            {num('opt_a_credit', 'A: เครดิตบริการ (บาท)', '0.01')}
            <div className="grid grid-cols-2 gap-3">
              {num('opt_b_product_credit', 'B: เครดิตสินค้า (บาท)', '0.01')}
              {num('opt_b_total_value', 'B: มูลค่ารวม (บาท)', '0.01', f.autoTotal ? 'คิดให้อัตโนมัติ = ราคา + เครดิตสินค้า' : undefined)}
            </div>
            {num('opt_c_treatments', 'C: จำนวนครั้งบริการ (ทีละ 0.5)', '0.5')}
            <ErrorText error={err} />
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
          </form>
        )}
      </Modal>
    </>
  );
}
