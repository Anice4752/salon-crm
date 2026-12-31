import { useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { dateTime, qty, today } from '../../lib/format.js';
import { Empty, PageHeader, Spinner } from '../../components/ui.jsx';
import { rangeError } from '../../lib/date-range.js';

const TYPE = { USAGE: 'เบิกใช้', PURCHASE: 'รับเข้า', DAMAGE: 'ของเสีย', ADJUST: 'ปรับยอด', RETURN: 'คืนสต๊อก' };

export default function InventoryLogs() {
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [type, setType] = useState('');
  const [productId, setProductId] = useState('');
  const bad = rangeError(from, to);
  const { data, error, reload } = useApi(bad ? null : `/inventory-logs?from=${from}&to=${to}${type ? `&type=${type}` : ''}${productId ? `&product_id=${productId}` : ''}`);
  const products = useApi('/products?all=1');
  return (
    <>
      <PageHeader title="Log การเบิกสินค้า" subtitle="บันทึกถาวร แก้ไข/ลบไม่ได้ (Immutable)"
        actions={<><select aria-label="กรองตามสินค้า" className="input w-auto max-w-56" value={productId} onChange={(e) => setProductId(e.target.value)}><option value="">ทุกสินค้า</option>{products.data?.map((p) => <option key={p.product_id} value={p.product_id}>{p.product_name}</option>)}</select>
          <select aria-label="ประเภทรายการ" className="input w-auto" value={type} onChange={(e) => setType(e.target.value)}><option value="">ทุกประเภท</option>{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <input type="date" aria-label="ตั้งแต่วันที่" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /><input type="date" aria-label="ถึงวันที่" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></>} />
      {!bad && !data && <Spinner error={error} onRetry={reload} />}
      <div className="card overflow-x-auto p-0">
        {bad || data?.length === 0 ? <Empty>{bad || 'ไม่มีรายการ'}</Empty> : (
          <table className="table">
            <thead><tr><th scope="col">เวลา</th><th scope="col">พนักงาน</th><th scope="col">ประเภท</th><th scope="col">สินค้า</th><th scope="col" className="text-right">จำนวน</th><th scope="col" className="text-right">คงเหลือ</th><th scope="col">Preset</th><th scope="col">Session</th><th scope="col">หมายเหตุ</th></tr></thead>
            <tbody>{data?.map((l) => (
              <tr key={l.log_id}>
                <td className="whitespace-nowrap">{dateTime(l.created_at)}</td><td>{l.staff_name || '-'}</td><td>{TYPE[l.transaction_type]}</td><td>{l.product_name}</td>
                <td className={`text-right font-medium ${l.quantity < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{l.quantity > 0 ? '+' : ''}{qty(l.quantity, l.unit)}</td>
                <td className="text-right">{l.stock_after != null ? qty(l.stock_after, l.unit) : '-'}</td>
                <td>{l.preset_name || '-'}</td><td>{l.session_id ? `#${l.session_id}` : '-'}</td><td className="text-stone-500">{l.note}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
