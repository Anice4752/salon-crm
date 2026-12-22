import { useState } from 'react';
import { firstMissing } from '../../lib/missing.js';
import { api } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { qty } from '../../lib/format.js';
import { adjustAmount } from '../../lib/stock.js';
import { formDirty } from '../../lib/draft.js';
import { Empty, ErrorText, Field, Modal, PageHeader, Spinner, StockBadge, useToast, WhyDisabled } from '../../components/ui.jsx';

export default function Stock() {
  const { data, error, reload } = useApi('/products', { intervalMs: 30000 });
  const [q, setQ] = useState('');
  const [adj, setAdj] = useState(null);
  if (!data) return <Spinner error={error} onRetry={reload} />;
  const list = (data || []).filter((p) => `${p.product_name} ${p.barcode || ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  const order = { CRITICAL: 0, WARNING: 1, OK: 2 };
  list.sort((a, b) => order[a.stock_status] - order[b.stock_status]);

  return (
    <>
      <PageHeader title="สต๊อกสินค้า" subtitle="หน่วยย่อย ml / g / หลอด — สีแดง/เหลือง = ต่ำกว่า Threshold" actions={<input aria-label="ค้นหาสินค้า" className="input w-56" placeholder="ค้นหา…" value={q} onChange={(e) => setQ(e.target.value)} />} />
      <div className="card overflow-x-auto p-0">
        <table className="table table-actions">
          <thead><tr><th scope="col">สินค้า</th><th scope="col">หมวด</th><th scope="col" className="text-right">คงเหลือ</th><th scope="col" className="text-right">Threshold</th><th scope="col">สถานะ</th><th scope="col"><span className="sr-only">จัดการ</span></th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.product_id}>
                <td className="font-medium">{p.product_name}{p.barcode && <div className="text-xs font-normal text-stone-600">บาร์โค้ด {p.barcode}</div>}{p.pack_unit && <div className="text-xs text-stone-600">1 {p.pack_unit} = {p.pack_size} {p.unit}</div>}</td>
                <td>{p.category_name || '-'}</td>
                <td className="text-right font-semibold">{qty(p.current_stock, p.unit)}</td>
                <td className="text-right text-stone-500">{qty(p.min_stock_level, p.unit)}</td>
                <td><StockBadge status={p.stock_status} /></td>
                <td className="text-right"><button className="btn-link" onClick={() => setAdj(p)}>รับเข้า/ปรับ</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <Empty>{q.trim() ? `ไม่พบสินค้า “${q.trim()}” — ลองค้นด้วยชื่อหรือเลขบาร์โค้ด` : 'ยังไม่มีสินค้า'}</Empty>}
      </div>
      {/* สร้างกล่องใหม่ทุกครั้งที่เปิด: ปิดแล้วค่าที่กรอกค้างไว้ต้องหาย */}
      {adj && <AdjustModal key={adj.product_id} product={adj} onClose={() => setAdj(null)} onSaved={reload} />}
    </>
  );
}

const EMPTY_ADJUST = { type: 'PURCHASE', quantity: '', reason: '', packs: true };

/** FR-08: ปรับสต๊อกด้วยมือพร้อมเหตุผล */
function AdjustModal({ product, onClose, onSaved }) {
  const { can } = useAuth();
  const [f, setF] = useState(EMPTY_ADJUST);
  const [err, setErr] = useState(null);
  const toast = useToast();
  const [busy, run] = useBusy();
  const { usePack, base } = adjustAmount(product, f);
  const negative = f.type !== 'ADJUST' && f.quantity !== '' && Number(f.quantity) <= 0;
  const save = async () => {
    setErr(null);
    try {
      await api(`/products/${product.product_id}/adjust`, { method: 'POST', body: { type: f.type, quantity: base, reason: f.reason } });
      toast('บันทึกแล้ว'); onSaved(); onClose();
    } catch (e) { setErr(e); }
  };
  return (
    <Modal open title={`ปรับสต๊อก: ${product.product_name}`} onClose={onClose} dirty={formDirty(EMPTY_ADJUST, f)}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
        <div className="text-sm text-stone-500">คงเหลือปัจจุบัน {qty(product.current_stock, product.unit)}</div>
        <Field label="ประเภท">
          <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
            <option value="PURCHASE">รับของเข้า (+)</option>
            {can('manager') && <option value="DAMAGE">ทิ้งของเสีย/หมดอายุ (−)</option>}
            {can('manager') && <option value="ADJUST">ปรับยอดให้ตรงของจริง (+/−)</option>}
          </select>
        </Field>
        <Field label={`จำนวน (${usePack ? product.pack_unit : product.unit})`} hint={[f.type === 'ADJUST' && 'ใส่ค่าติดลบเพื่อลดสต๊อก', usePack && `= ${qty(base, product.unit)}`].filter(Boolean).join(' · ') || undefined}>
          <input className="input" type="number" step="0.01" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} />
        </Field>
        {Number(product.pack_size) > 1 && (
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.packs} onChange={(e) => setF({ ...f, packs: e.target.checked })} /> นับเป็น {product.pack_unit} ({product.pack_size} {product.unit})</label>
        )}
        <Field label="เหตุผล (บังคับ)"><input className="input" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="เช่น รับของจากซัพพลายเออร์ / ขวดแตก" /></Field>
        <ErrorText error={err} />
        <div>
          <button type="submit" className="btn-primary w-full" disabled={busy || !f.quantity || negative || !f.reason}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
          <WhyDisabled reason={firstMissing([[f.quantity, 'ใส่จำนวนก่อน'], [!negative, 'จำนวนต้องมากกว่า 0'], [f.reason, 'ใส่เหตุผลก่อน']])} />
        </div>
      </form>
    </Modal>
  );
}
