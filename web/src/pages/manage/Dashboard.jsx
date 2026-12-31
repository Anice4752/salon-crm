import { Link } from 'react-router';
import { useApi } from '../../lib/hooks.js';
import { baht, qty } from '../../lib/format.js';
import { birthdaySoonLabel } from '../../lib/birthday.js';
import ExpiringPackages from '../../components/ExpiringPackages.jsx';
import { BirthdayTag, Empty, PageHeader, Spinner } from '../../components/ui.jsx';

export default function Dashboard() {
  const { data, error, reload } = useApi('/dashboard', { intervalMs: 30000 });
  const birthdays = useApi('/customers/birthdays');
  if (!data) return <Spinner error={error} onRetry={reload} />;
  const maxUsed = Math.max(1, ...data.top_usage_7d.map((u) => Number(u.used)));
  return (
    <>
      <PageHeader title="Dashboard" subtitle="ภาพรวมวันนี้" />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="ยอดขายวันนี้" value={baht(data.sales_today)} />
        <Stat label="จำนวนบิลวันนี้" value={data.bills_today} />
        <Stat label="โต๊ะที่กำลังบริการ" value={`${data.tables.busy} / ${data.tables.total}`} />
        <Stat label="นัดที่รอวันนี้" value={data.appointments_today} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="mb-3 flex justify-between"><h2 className="font-semibold">สินค้าต่ำกว่า Threshold</h2><Link className="text-sm text-brand-600" to="/purchase-orders">สร้าง PO →</Link></div>
          {data.low_stock.length === 0 ? <Empty>สต๊อกปกติทั้งหมด</Empty> : (
            <ul className="divide-y divide-stone-100 text-sm">
              {data.low_stock.map((p) => (
                <li key={p.product_id} className="flex justify-between py-2">
                  <span>{Number(p.current_stock) <= 0 ? '⛔' : '⚠️'} {p.product_name}</span>
                  <span className="text-stone-500">{qty(p.current_stock, p.unit)} / {qty(p.min_stock_level, p.unit)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <BirthdayCard api={birthdays} />
        <ExpiringPackages />
        <section className="card">
          <h2 className="mb-3 font-semibold">สินค้าที่ใช้มากที่สุด 7 วัน</h2>
          {data.top_usage_7d.length === 0 ? <Empty>ยังไม่มีการเบิก</Empty> : (
            <div className="space-y-2">
              {data.top_usage_7d.map((u) => (
                <div key={u.product_name} className="text-sm">
                  <div className="flex justify-between"><span>{u.product_name}</span><span className="text-stone-500">{qty(u.used, u.unit)}</span></div>
                  <div className="h-2 rounded bg-stone-100"><div className="h-2 rounded bg-brand-500" style={{ width: `${(Number(u.used) / maxUsed) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
const MONTH = new Intl.DateTimeFormat('th-TH', { month: 'short', timeZone: 'Asia/Bangkok' });

/** ลูกค้าเกิดเดือนนี้ เรียงตามวัน — วันนี้เด่น, ใน 6 วันข้างหน้ามีป้ายนับถอยหลัง (ร้านใช้ทำโปรวันเกิดเอง) */
function BirthdayCard({ api: b }) {
  const month = MONTH.format(new Date());
  return (
    <section className="card">
      <h2 className="mb-3 font-semibold">🎂 ลูกค้าเกิดเดือนนี้ {b.data && <span className="text-sm font-normal text-stone-600">({b.data.length} คน)</span>}</h2>
      {!b.data ? <Spinner error={b.error} onRetry={b.reload} /> : b.data.length === 0 ? <Empty>ไม่มีลูกค้าเกิดเดือนนี้</Empty> : (
        <ul className="divide-y divide-stone-100 text-sm">
          {b.data.map((c) => (
            <li key={c.customer_id} className={`flex flex-wrap items-center justify-between gap-2 py-2 ${c.birthday_today ? '-mx-2 rounded-lg bg-pink-50 px-2' : ''}`}>
              <span className="flex items-center gap-2">
                <span className="w-14 shrink-0 font-semibold text-stone-700">{c.birthday_day} {month}</span>
                <Link className="hover:underline" to={`/customers/${c.customer_id}`}>{c.customer_name}</Link>
                {c.birthday_today ? <BirthdayTag today /> : birthdaySoonLabel(c.birthday_in_days) && <span className="badge bg-pink-100 text-pink-800">{birthdaySoonLabel(c.birthday_in_days)}</span>}
              </span>
              <a className="text-stone-700 underline" href={`tel:${c.phone}`}>{c.phone}</a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const Stat = ({ label, value }) => <div className="card"><div className="text-sm text-stone-500">{label}</div><div className="mt-1 text-[1.75rem] font-semibold text-brand-700">{value}</div></div>;
