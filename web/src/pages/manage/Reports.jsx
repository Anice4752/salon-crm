import { useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { baht, date, PAYMENT_LABEL, qty, today } from '../../lib/format.js';
import { Empty, PageHeader, Spinner } from '../../components/ui.jsx';
import { rangeError } from '../../lib/date-range.js';

const firstOfMonth = () => `${today().slice(0, 8)}01`;

/** ตารางการเบิกสินค้า — แยก component และ key ตามวิธีแยก เพื่อไม่เอาข้อมูลของการแยกแบบเก่ามาแสดงด้วยรูปแบบของแบบใหม่ตอนกำลังโหลด (เช่น ชื่อสินค้าถูกแปลงเป็นวันที่ "Invalid Date") */
function UsageTable({ from, to, groupBy }) {
  const usage = useApi(`/reports/usage?from=${from}&to=${to}&group_by=${groupBy}`);
  if (!usage.data) return <Spinner error={usage.error} onRetry={usage.reload} />;
  return (
    <div className="card overflow-x-auto p-0">
      {usage.data.length === 0 ? <Empty>ไม่มีข้อมูล</Empty> : (
        <table className="table">
          <thead><tr>{groupBy !== 'product' && <th scope="col">{{ staff: 'พนักงาน', preset: 'Preset', day: 'วันที่' }[groupBy]}</th>}<th scope="col">สินค้า</th><th scope="col" className="text-right">ปริมาณที่ใช้</th><th scope="col" className="text-right">จำนวนครั้ง</th></tr></thead>
          <tbody>{usage.data.map((r, i) => (
            <tr key={i}>{groupBy !== 'product' && <td className="font-medium">{groupBy === 'day' ? date(r.label) : r.label}</td>}<td>{r.product_name}</td><td className="text-right">{qty(r.total_used, r.unit)}</td><td className="text-right">{r.times}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

export default function Reports() {
  const [from, setFrom] = useState(firstOfMonth());
  const [to, setTo] = useState(today());
  const [tab, setTab] = useState('usage');
  const [groupBy, setGroupBy] = useState('staff');
  const bad = rangeError(from, to);
  const sales = useApi(tab === 'sales' && !bad ? `/reports/sales?from=${from}&to=${to}` : null);

  return (
    <>
      <PageHeader title="รายงาน" actions={<><input type="date" aria-label="ตั้งแต่วันที่" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /><input type="date" aria-label="ถึงวันที่" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></>} />
      <div className="mb-4 flex gap-2">
        {[['usage', 'การเบิกสินค้า (FR-07)'], ['sales', 'ยอดขาย']].map(([k, l]) => <button key={k} aria-pressed={tab === k} className={tab === k ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {bad && <section className="card"><Empty>{bad}</Empty></section>}
      {tab === 'sales' && !bad && !sales.data && <Spinner error={sales.error} onRetry={sales.reload} />}

      {tab === 'usage' && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm" role="group" aria-labelledby="group-by-label">
            <span id="group-by-label">แยกตาม</span> {[['staff', 'พนักงาน'], ['preset', 'Preset'], ['product', 'สินค้า'], ['day', 'วัน']].map(([k, l]) => (
              <button key={k} aria-pressed={groupBy === k} className={`min-h-8 rounded-full px-3 text-sm font-medium ${groupBy === k ? 'bg-brand-600 text-white' : 'bg-stone-200 text-ink hover:bg-stone-300'}`} onClick={() => setGroupBy(k)}>{l}</button>
            ))}
          </div>
          {!bad && <UsageTable key={groupBy} from={from} to={to} groupBy={groupBy} />}
        </>
      )}

      {tab === 'sales' && !bad && sales.data?.by_day.length === 0 && <section className="card"><Empty>ไม่มีข้อมูล</Empty></section>}
      {tab === 'sales' && !bad && sales.data?.by_day.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card overflow-x-auto p-0 lg:col-span-2">
            <table className="table"><thead><tr><th scope="col">วันที่</th><th scope="col" className="text-right">บิล</th><th scope="col" className="text-right">ยอดสุทธิ</th></tr></thead>
              <tbody>{sales.data.by_day.map((d) => <tr key={d.day}><td>{date(d.day)}</td><td className="text-right">{d.bills}</td><td className="text-right">{baht(d.net)}</td></tr>)}</tbody></table>
          </section>
          <section className="card"><h3 className="mb-2 font-semibold">แยกตามช่องทางชำระ</h3>
            {sales.data.by_method.map((m) => <div key={m.payment_method} className="flex justify-between text-sm"><span>{PAYMENT_LABEL[m.payment_method] || m.payment_method} ({m.bills})</span><span>{baht(m.net)}</span></div>)}</section>
          <section className="card"><h3 className="mb-2 font-semibold">ยอดตามพนักงาน</h3>
            {sales.data.by_staff.map((m) => <div key={m.staff_name} className="flex justify-between text-sm"><span>{m.staff_name} ({m.items} รายการ)</span><span>{baht(m.revenue)}</span></div>)}</section>
        </div>
      )}
    </>
  );
}
