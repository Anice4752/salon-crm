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

const Row = ({ label, value, strong, minus }) => <div className={`flex justify-between gap-3 py-0.5 text-sm ${strong ? 'border-t border-stone-200 pt-1.5 font-semibold' : ''}`}><span>{label}</span><span>{minus && Number(value) > 0 ? '−' : ''}{baht(value)}</span></div>;

/** กำไรโดยประมาณ: ยอดขาย − ทุนของที่ออกจากสต๊อกจริง − ค่าคอม (ยังไม่หักค่าเช่า น้ำไฟ เงินเดือน) */
function ProfitReport({ from, to }) {
  const { data: p, error, reload } = useApi(`/reports/profit?from=${from}&to=${to}`);
  if (!p) return <Spinner error={error} onRetry={reload} />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card" aria-label="สรุปกำไร">
        <h3 className="mb-2 font-semibold">กำไรโดยประมาณ</h3>
        <Row label="ยอดขาย (หลังหักส่วนลด)" value={p.sales} />
        <Row label="ของที่ใช้ทำบริการ" value={p.service_cost} minus />
        <Row label="ทุนสินค้าที่ขายหน้าร้าน" value={p.retail_cost} minus />
        <Row label="ของเสีย" value={p.damage_cost} minus />
        <Row label={`ค่าคอมมิชชันช่าง (${Math.round(p.commission_rate * 100)}% ของค่าบริการ)`} value={p.commission} minus />
        <Row label="เหลือ" value={p.profit} strong />
        <p className="mt-2 text-xs text-stone-600">ยังไม่หักค่าเช่า น้ำไฟ เงินเดือน · ทุนคิดจากของที่ออกจากสต๊อกจริง ใช้ราคาทุนตอนที่ตัดสต๊อก</p>
        {p.no_cost.length > 0 && <p role="note" className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">⚠️ ยังไม่ได้ใส่ราคาทุน {p.no_cost.length} รายการ ({p.no_cost.slice(0, 5).map((x) => x.product_name).join(', ')}{p.no_cost.length > 5 ? ' …' : ''}) — กำไรจริงจะน้อยกว่านี้</p>}
      </section>
      <section className="card"><h3 className="mb-2 font-semibold">ทุนสินค้าที่ใช้มากที่สุด</h3>
        {p.by_product.length === 0 ? <Empty>ไม่มีข้อมูล</Empty> : p.by_product.map((x) => <div key={x.product_name} className="flex justify-between gap-3 text-sm"><span>{x.product_name} ({qty(x.used, x.unit)})</span><span>{baht(x.cost)}</span></div>)}</section>
      <section className="card overflow-x-auto p-0 lg:col-span-2">
        {p.by_day.length === 0 ? <Empty>ไม่มีข้อมูล</Empty> : (
          <table className="table"><thead><tr><th scope="col">วันที่</th><th scope="col" className="text-right">ยอดขาย</th><th scope="col" className="text-right">ทุนสินค้า</th><th scope="col" className="text-right">ค่าคอม</th><th scope="col" className="text-right">เหลือ</th></tr></thead>
            <tbody>{p.by_day.map((d) => <tr key={d.day}><td>{date(d.day)}</td><td className="text-right">{baht(d.sales)}</td><td className="text-right">{baht(d.service_cost + d.retail_cost + d.damage_cost)}</td><td className="text-right">{baht(d.commission)}</td><td className={`text-right ${d.profit < 0 ? 'text-red-700' : ''}`}>{baht(d.profit)}</td></tr>)}</tbody></table>
        )}
      </section>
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
        {[['usage', 'การเบิกสินค้า (FR-07)'], ['sales', 'ยอดขาย'], ['profit', 'กำไร']].map(([k, l]) => <button key={k} aria-pressed={tab === k} className={tab === k ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {bad && <section className="card"><Empty>{bad}</Empty></section>}
      {tab === 'sales' && !bad && !sales.data && <Spinner error={sales.error} onRetry={sales.reload} />}

      {tab === 'profit' && !bad && <ProfitReport key={`${from}${to}`} from={from} to={to} />}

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
          {sales.data.summary && (
            <section className="card lg:col-span-2" aria-label="ยอดสองตารางต่างกันเพราะอะไร"><h3 className="mb-2 font-semibold">เทียบยอดของช่างกับยอดขาย</h3>
              <Row label="ยอดตามพนักงาน (ราคาเต็มก่อนหักส่วนลด)" value={sales.data.summary.by_staff} />
              <Row label="ส่วนลดโปรโมชันและแพ็กเกจที่ใช้" value={sales.data.summary.discounts} minus />
              <div className="flex justify-between gap-3 py-0.5 text-sm"><span>ขายแพ็กเกจ (ไม่นับเป็นงานของช่าง)</span><span>+{baht(sales.data.summary.packages)}</span></div>
              <Row label="ยอดขายสุทธิ" value={sales.data.summary.net} strong /></section>
          )}
        </div>
      )}
    </>
  );
}
