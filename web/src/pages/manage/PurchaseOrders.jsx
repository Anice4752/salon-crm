import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { baht, dateTime } from '../../lib/format.js';
import { ErrorText, Field, Modal, PageHeader, Spinner, useDialog, useToast, WhyDisabled } from '../../components/ui.jsx';
import { firstMissing } from '../../lib/missing.js';
import { addLowStock, changeUnit, lineForProduct, receivedText, zeroCostLines } from '../../lib/purchase-order.js';

const STATUS = { ORDERED: ['สั่งแล้ว', 'bg-sky-100 text-sky-700'], PARTIAL: ['รับบางส่วน', 'bg-amber-100 text-amber-800'], RECEIVED: ['รับของแล้ว', 'bg-emerald-100 text-emerald-700'], CANCELLED: ['ยกเลิก', 'bg-stone-100'] };

export default function PurchaseOrders() {
  const { data, error, reload } = useApi('/purchase-orders');
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const { confirm } = useDialog();
  const act = async (po, action) => {
    const ask = {
      receive: { title: `รับของตาม ${po.po_number}?`, message: `${po.status === 'PARTIAL' ? 'รับเฉพาะของที่ยังไม่มา ' : ''}สต๊อกจะเพิ่มทันที: ${po.items.map((i) => `${i.product_name} ${i.quantity_ordered} ${i.unit_type === 'PACK' ? 'แพ็ก' : i.unit}${po.status === 'PARTIAL' ? ` (${receivedText(i)})` : ''}`).join(', ')}`, okText: 'ยืนยันรับของ' },
      cancel: { title: `ยกเลิก ${po.po_number}?`, okText: 'ยกเลิก PO', cancelText: 'ไม่ยกเลิก', danger: true },
      close: { title: `ปิด ${po.po_number}?`, message: 'ของที่ยังไม่มาจะไม่ขึ้นในรายการรอรับอีก สต๊อกไม่เปลี่ยน', okText: 'ปิดใบ', cancelText: 'ยังไม่ปิด' },
    };
    if (!(await confirm(ask[action]))) return;
    try { await api(`/purchase-orders/${po.po_id}/${action}`, { method: 'POST' }); toast('บันทึกแล้ว'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <>
      <PageHeader title="ใบสั่งซื้อสินค้า (PO)" subtitle="ของมาถึงแล้วให้สแกนที่หน้า “รับของเข้าร้าน” หรือกดรับครบทั้งใบ" actions={<button className="btn-primary" onClick={() => setOpen(true)}>+ สร้าง PO</button>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="space-y-3">
        {data?.map((po) => (
          <div key={po.po_id} className="card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><b>{po.po_number}</b> · {po.supplier_name || 'ไม่ระบุซัพพลายเออร์'} <span className={`badge ${STATUS[po.status][1]}`}>{STATUS[po.status][0]}</span>
                <div className="text-xs text-stone-600">{dateTime(po.ordered_date)} · โดย {po.created_by_name}</div></div>
              <div className="flex items-center gap-2"><b>{baht(po.total_cost)}</b>
                {['ORDERED', 'PARTIAL'].includes(po.status) && <button className="btn-primary" onClick={() => act(po, 'receive')}>รับครบทั้งใบ</button>}
                {po.status === 'ORDERED' && <button className="btn-secondary" onClick={() => act(po, 'cancel')}>ยกเลิก</button>}
                {po.status === 'PARTIAL' && <button className="btn-secondary" onClick={() => act(po, 'close')}>ปิดใบ ของที่เหลือไม่มาแล้ว</button>}</div>
            </div>
            <ul className="mt-2 text-sm text-stone-600">{po.items.map((i, k) => <li key={k}>• {i.product_name} {i.quantity_ordered} {i.unit_type === 'PACK' ? `แพ็ก (×${i.pack_size} ${i.unit})` : i.unit} @ {baht(i.unit_cost)}{(po.status === 'PARTIAL' || (po.status === 'RECEIVED' && Number(i.quantity_received) !== i.quantity_ordered * (i.unit_type === 'PACK' ? i.pack_size || 1 : 1))) && <b className="font-medium text-amber-800"> · {receivedText(i)}</b>}</li>)}</ul>
          </div>
        ))}
      </div>
      <CreatePo open={open} onClose={() => setOpen(false)} onSaved={reload} />
    </>
  );
}

/** หัวข้อช่องที่มองเห็น (ช่องมี aria-label ของตัวเองแล้ว) */
const Cap = ({ children }) => <span className="mb-1 block text-xs text-stone-600" aria-hidden="true">{children}</span>;

function CreatePo({ open, onClose, onSaved }) {
  const products = useApi(open ? '/products' : null);
  const suppliers = useApi(open ? '/suppliers' : null);
  const [supplierId, setSupplierId] = useState('');
  const [newSupplier, setNewSupplier] = useState('');
  const [items, setItems] = useState([]);
  const [err, setErr] = useState(null);
  const low = products.data?.filter((p) => p.stock_status !== 'OK') || [];
  const addLow = () => setItems((cur) => addLowStock(cur, low));
  const setLine = (i, line) => setItems(items.map((x, j) => (j === i ? line : x)));
  const upd = (i, k, v) => setLine(i, { ...items[i], [k]: v });
  const close = () => { setItems([]); setNewSupplier(''); setSupplierId(''); setErr(null); onClose(); };
  const zero = zeroCostLines(items);
  const total = items.reduce((s, x) => s + Number(x.quantity_ordered || 0) * Number(x.unit_cost || 0), 0);
  const [busy, run] = useBusy();
  const save = async () => {
    setErr(null);
    try {
      let sid = supplierId ? Number(supplierId) : null;
      if (newSupplier) sid = (await api('/suppliers', { method: 'POST', body: { supplier_name: newSupplier } })).supplier_id;
      await api('/purchase-orders', { method: 'POST', body: { supplier_id: sid, items: items.map((i) => ({ ...i, product_id: Number(i.product_id), quantity_ordered: Number(i.quantity_ordered), unit_cost: Number(i.unit_cost) })) } });
      onSaved(); close();
    } catch (e) { setErr(e); }
  };
  return (
    <Modal open={open} title="สร้างใบสั่งซื้อ" onClose={close} wide dirty={items.length > 0 || Boolean(newSupplier.trim() || supplierId)}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ซัพพลายเออร์"><select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">-</option>{suppliers.data?.map((s) => <option key={s.supplier_id} value={s.supplier_id}>{s.supplier_name}</option>)}</select></Field>
          <Field label="หรือเพิ่มซัพพลายเออร์ใหม่"><input className="input" value={newSupplier} onChange={(e) => setNewSupplier(e.target.value)} /></Field>
        </div>
        {low.length > 0 && <button type="button" className="btn-secondary" onClick={addLow}>⚡ เติมสินค้าที่ต่ำกว่า Threshold ({low.length})</button>}
        {items.map((it, i) => {
          const p = products.data?.find((x) => x.product_id === Number(it.product_id));
          return (
            <div key={i} className="flex flex-wrap items-end gap-2 border-b border-stone-100 pb-2 sm:flex-nowrap sm:border-0 sm:pb-0">
              <div className="min-w-0 basis-full sm:basis-auto sm:flex-1"><Cap>สินค้า</Cap><select aria-label={`สินค้ารายการที่ ${i + 1}`} className="input" value={it.product_id} onChange={(e) => setLine(i, lineForProduct(it, products.data?.find((x) => String(x.product_id) === e.target.value)))}><option value="">สินค้า</option>{products.data?.map((x) => <option key={x.product_id} value={x.product_id}>{x.product_name}</option>)}</select></div>
              <div className="w-28 shrink-0"><Cap>หน่วย</Cap><select aria-label={`หน่วยรายการที่ ${i + 1}`} className="input" value={it.unit_type} onChange={(e) => setLine(i, changeUnit(it, e.target.value, p))}><option value="PACK">{p?.pack_unit || 'แพ็ก'}</option><option value="BASE">{p?.unit || 'หน่วย'}</option></select></div>
              <div className="w-20 shrink-0"><Cap>จำนวน</Cap><input aria-label={`จำนวนรายการที่ ${i + 1}`} className="input" type="number" min={1} value={it.quantity_ordered} onChange={(e) => upd(i, 'quantity_ordered', e.target.value)} /></div>
              <div className="w-28 shrink-0"><Cap>ราคา/หน่วย (฿)</Cap><input min={0} step="any" aria-label={`ราคาต่อหน่วยรายการที่ ${i + 1}`} className="input" type="number" placeholder="ราคา/หน่วย" value={it.unit_cost} onChange={(e) => upd(i, 'unit_cost', e.target.value)} /></div>
              <button type="button" aria-label={`ลบรายการที่ ${i + 1}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-red-700 hover:bg-red-50" onClick={() => setItems(items.filter((_, j) => j !== i))}>✕</button>
            </div>
          );
        })}
        <button type="button" className="btn-link underline" onClick={() => setItems([...items, { product_id: '', unit_type: 'PACK', quantity_ordered: 1, unit_cost: 0 }])}>+ เพิ่มรายการ</button>
        {items.length > 0 && <div className="flex justify-between border-t border-stone-200 pt-2 font-semibold"><span>รวม</span><span>{baht(total)}</span></div>}
        {zero.length > 0 && <p role="status" className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">⚠️ รายการที่ {zero.join(', ')} ราคา ฿0 — ต้นทุนในรายงานจะผิด ถ้าไม่ใช่ของแถมให้ใส่ราคาก่อนบันทึก</p>}
        <ErrorText error={err} />
        <div>
          <button type="submit" className="btn-primary w-full" disabled={busy || items.length === 0 || items.some((x) => !x.product_id)}>{busy ? 'กำลังบันทึก…' : 'บันทึก PO'}</button>
          <WhyDisabled reason={firstMissing([[items.length, 'กด “+ เพิ่มรายการ” เพื่อใส่สินค้าอย่างน้อย 1 รายการ'], [items.every((x) => x.product_id), 'เลือกสินค้าให้ครบทุกรายการ หรือกด ✕ ลบรายการที่ว่าง']])} />
        </div>
      </form>
    </Modal>
  );
}
