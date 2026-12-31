import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi, useBusy, useDraft } from '../../lib/hooks.js';
import { baht, qty } from '../../lib/format.js';
import { barcodeAdvice, newShopBarcode } from '../../lib/barcode.js';
import { ErrorText, Field, Modal, PageHeader, Spinner, StockBadge, useDialog, useToast } from '../../components/ui.jsx';

const UNITS = ['ml', 'g', 'หลอด', 'ขวด', 'ชิ้น', 'ซอง', 'กระปุก', 'แผ่น'];
const blank = { product_name: '', barcode: '', category_id: '', unit: 'ml', pack_unit: '', pack_size: 1, price: 0, cost_price: '', min_stock_level: 0, initial_stock: 0 };

const ADVICE_TONE = { none: 'text-stone-600', ok: 'text-emerald-800', warn: 'font-medium text-amber-800', error: 'font-medium text-red-700' };
const ADVICE_MARK = { none: '', ok: '✓ ', warn: '⚠️ ', error: '✕ ' };

/** FR-01: เพิ่มสินค้าพร้อมหน่วยวัดและ Threshold */
export default function Products() {
  const { data, error, reload } = useApi('/products?all=1');
  const cats = useApi('/product-categories');
  const [f, setF, dirty] = useDraft();
  const [err, setErr] = useState(null);
  const { ask, confirm } = useDialog();
  const toast = useToast();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const [busy, run] = useBusy();
  const advice = barcodeAdvice(f?.barcode, data || [], f?.product_id ?? null);
  const save = async () => {
    setErr(null);
    // เลขเดิมที่ไม่ได้แตะ ไม่ถามซ้ำทุกครั้งที่แก้อย่างอื่น
    const changed = f.barcode.trim() !== (data?.find((p) => p.product_id === f.product_id)?.barcode || '');
    if (changed && advice.level === 'error') { setErr({ message: `บาร์โค้ด: ${advice.text}` }); return; }
    if (changed && advice.level === 'warn' && !(await confirm({ title: 'เลขบาร์โค้ดอาจไม่ถูก', message: `${f.barcode.trim()} — ${advice.text} ถ้าเลขผิด เครื่องสแกนจะหาสินค้านี้ไม่เจอ`, okText: 'บันทึกทั้งอย่างนี้', cancelText: 'กลับไปแก้' }))) return;
    const body = { ...f, category_id: f.category_id ? Number(f.category_id) : null, cost_price: f.cost_price === '' ? null : f.cost_price, pack_unit: f.pack_unit || null };
    try { await api(f.product_id ? `/products/${f.product_id}` : '/products', { method: f.product_id ? 'PUT' : 'POST', body }); setF(null); reload(); } catch (e) { setErr(e); }
  };
  const toggle = async (p) => {
    const stop = p.is_active;
    if (!(await confirm({ title: stop ? `เลิกใช้ ${p.product_name}?` : `กลับมาใช้ ${p.product_name}?`, message: stop ? `จะไม่ขึ้นบนเว็บลูกค้า หน้าสต๊อก และช่องเลือกสินค้า และไม่แจ้งเตือนอีก${Number(p.current_stock) > 0 ? ` (ยังเหลือในระบบ ${qty(p.current_stock, p.unit)})` : ''} ประวัติเก่ายังอยู่ เปิดกลับได้ภายหลัง` : 'จะกลับมาให้เลือกได้อีกครั้ง', okText: stop ? 'เลิกใช้' : 'กลับมาใช้', cancelText: 'กลับ', danger: stop }))) return;
    try { await api(`/products/${p.product_id}`, { method: 'PATCH', body: { is_active: !stop } }); toast(stop ? 'เลิกใช้สินค้าแล้ว' : 'กลับมาใช้สินค้าแล้ว'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const addCat = async () => {
    const name = await ask({ title: 'เพิ่มหมวดสินค้า', label: 'ชื่อหมวดสินค้าใหม่', okText: 'เพิ่ม' });
    if (!name) return;
    try { const c = await api('/product-categories', { method: 'POST', body: { category_name: name } }); await cats.reload(); setF((cur) => cur && { ...cur, category_id: String(c.category_id) }); } catch (e) { setErr(e); }
  };

  return (
    <>
      <PageHeader title="สินค้า & Threshold" subtitle="กำหนดหน่วยย่อยและเกณฑ์แจ้งเตือนของแต่ละสินค้า" actions={<button className="btn-primary" onClick={() => { setErr(null); setF({ ...blank }); }}>+ เพิ่มสินค้า</button>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="card overflow-x-auto p-0">
        <table className="table table-actions">
          <thead><tr><th scope="col">สินค้า</th><th scope="col">หมวด</th><th scope="col">หน่วย</th><th scope="col" className="text-right">คงเหลือ</th><th scope="col" className="text-right">Threshold</th><th scope="col" className="text-right">ราคาขาย</th><th scope="col">สถานะ</th><th scope="col"><span className="sr-only">จัดการ</span></th></tr></thead>
          <tbody>{data?.map((p) => (
            <tr key={p.product_id} className={p.is_active ? '' : 'text-stone-500'}>
              <td className="font-medium">{p.product_name} {!p.is_active && <span className="badge bg-stone-200 text-stone-700">เลิกใช้แล้ว</span>}{p.barcode && <div className="text-xs text-stone-600">{p.barcode}</div>}</td>
              <td>{p.category_name || '-'}</td><td>{p.unit}{p.pack_unit && ` (${p.pack_unit}=${p.pack_size})`}</td>
              <td className="text-right">{qty(p.current_stock, p.unit)}</td><td className="text-right">{qty(p.min_stock_level, p.unit)}</td>
              <td className="text-right">{p.price > 0 ? baht(p.price) : <span className="text-stone-600">ใช้ในร้าน</span>}</td>
              <td><StockBadge status={p.stock_status} /></td>
              <td><button className="btn-link" onClick={() => { setErr(null); setF({ ...p, category_id: p.category_id ? String(p.category_id) : '', barcode: p.barcode || '', pack_unit: p.pack_unit || '', cost_price: p.cost_price ?? '' }); }}>แก้ไข</button>{' '}<button className="btn-link" onClick={() => toggle(p)}>{p.is_active ? 'เลิกใช้' : 'กลับมาใช้'}</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <Modal open={Boolean(f)} title={f?.product_id ? 'แก้ไขสินค้า' : 'เพิ่มสินค้า'} onClose={() => setF(null)} dirty={dirty}>
        {f && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
            <Field label="ชื่อสินค้า"><input className="input" value={f.product_name} onChange={set('product_name')} /></Field>
            <div>
              <label className="label" htmlFor="product-barcode">บาร์โค้ด</label>
              <div className="flex gap-2">
                <input id="product-barcode" className="input" autoComplete="off" spellCheck={false} aria-describedby="barcode-advice" value={f.barcode} onChange={set('barcode')} />
                {!f.barcode && <button type="button" className="btn-secondary shrink-0 px-3" disabled={!data} onClick={() => setF({ ...f, barcode: newShopBarcode(data) })}>สร้างเลขให้</button>}
              </div>
              <p id="barcode-advice" role="status" className={`mt-1 text-xs ${ADVICE_TONE[advice.level]}`}>
                {ADVICE_MARK[advice.level]}{advice.text}{advice.level === 'ok' && f.barcode.startsWith('20') && ' · เลขของร้าน พิมพ์แท่งไปติดได้ที่หน้า “พิมพ์ QR สินค้า”'}
                {advice.fix && <> <button type="button" className="btn-link underline" onClick={() => setF({ ...f, barcode: advice.fix })}>ใช้ {advice.fix}</button></>}
              </p>
            </div>
            <div className="grid gap-3">
              <Field label="หมวด"><div className="flex gap-1"><select className="input" value={f.category_id} onChange={set('category_id')}><option value="">-</option>{cats.data?.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}</select><button type="button" className="btn-secondary px-2" onClick={addCat}>+</button></div></Field>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="หน่วยย่อย (ตัดสต๊อก)"><select className="input" value={f.unit} onChange={set('unit')}>{[...new Set([...UNITS, f.unit])].map((u) => <option key={u}>{u}</option>)}</select></Field>
              <Field label="หน่วยแพ็ก"><input className="input" placeholder="ขวด/กล่อง" value={f.pack_unit} onChange={set('pack_unit')} /></Field>
              <Field label={`1 แพ็ก = ? ${f.unit}`}><input className="input" type="number" value={f.pack_size} onChange={set('pack_size')} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={`Threshold แจ้งเตือน (${f.unit})`}><input className="input" type="number" step="0.01" value={f.min_stock_level} onChange={set('min_stock_level')} /></Field>
              {!f.product_id && <Field label={`สต๊อกเริ่มต้น (${f.unit})`}><input className="input" type="number" step="0.01" value={f.initial_stock} onChange={set('initial_stock')} /></Field>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ราคาขาย (0 = ใช้ในร้านเท่านั้น)"><input className="input" type="number" value={f.price} onChange={set('price')} /></Field>
              <Field label="ราคาทุน/แพ็ก" hint="รับของตาม PO แล้วระบบเปลี่ยนเป็นทุนล่าสุดให้"><input className="input" type="number" value={f.cost_price} onChange={set('cost_price')} /></Field>
            </div>
            {f.product_id && <p className="text-xs text-stone-600">การเปลี่ยนจำนวนสต๊อกให้ทำที่หน้า "สต๊อกสินค้า" เพื่อบันทึกเหตุผลลง Log</p>}
            <ErrorText error={err} />
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
          </form>
        )}
      </Modal>
    </>
  );
}
