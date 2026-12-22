import { api } from '../../lib/api.js';
import { useApi, ALERTS_CHANGED } from '../../lib/hooks.js';
import { Link } from 'react-router';
import { dateTime, qty } from '../../lib/format.js';
import { Empty, PageHeader, Spinner } from '../../components/ui.jsx';

export default function Alerts() {
  const { data, error, reload } = useApi('/alerts?all=1');
  const birthdays = useApi('/customers/birthdays');
  const todays = birthdays.data?.filter((b) => b.birthday_today) || [];
  const markAll = async () => { await api('/alerts/read', { method: 'POST', body: {} }); reload(); window.dispatchEvent(new Event(ALERTS_CHANGED)); };
  return (
    <>
      <PageHeader title="แจ้งเตือน" actions={<button className="btn-secondary" onClick={markAll}>อ่านทั้งหมดแล้ว</button>} />
      {todays.length > 0 && (
        <section className="mb-5" aria-labelledby="bd-today">
          <h2 id="bd-today" className="mb-2 font-semibold">🎂 วันเกิดวันนี้</h2>
          <div className="space-y-2">
            {todays.map((b) => (
              <div key={b.customer_id} className="card flex flex-wrap items-center justify-between gap-2 border-pink-300 bg-pink-50">
                <Link className="font-semibold hover:underline" to={`/customers/${b.customer_id}`}>{b.customer_name}</Link>
                <a className="text-sm text-stone-700 underline" href={`tel:${b.phone}`}>{b.phone}</a>
              </div>
            ))}
          </div>
        </section>
      )}
      <h2 className="mb-2 font-semibold">สต๊อก</h2>
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="space-y-2">
        {data?.length === 0 && <Empty>ไม่มีการแจ้งเตือน</Empty>}
        {data?.map((a) => (
          <div key={a.alert_id} className={`card flex items-center justify-between ${a.is_read ? 'bg-stone-50' : ''} ${a.level === 'CRITICAL' ? 'border-red-300' : 'border-amber-300'}`}>
            <div>
              <div className="font-semibold">{a.level === 'CRITICAL' ? '⛔ สต๊อกหมด' : '⚠️ สต๊อกใกล้หมด'}: {a.product_name} {a.is_read && <span className="badge ml-1 bg-stone-200 font-normal text-stone-700">อ่านแล้ว</span>}</div>
              <div className="text-sm text-stone-500">ตอนแจ้ง {qty(a.stock_at, a.unit)} (เกณฑ์ {qty(a.threshold, a.unit)}) · ตอนนี้ {qty(a.current_stock, a.unit)} {a.line_sent && '· ส่ง LINE แล้ว'}</div>
            </div>
            <div className="text-xs text-stone-600">{dateTime(a.created_at)}</div>
          </div>
        ))}
      </div>
    </>
  );
}
