import { Link } from 'react-router';
import { useApi } from '../lib/hooks.js';
import { date } from '../lib/format.js';
import { Empty, Spinner } from './ui.jsx';

const left = (d) => (d <= 0 ? 'หมดอายุวันนี้' : `เหลือ ${d} วัน`);

/** แพ็กเกจที่จะหมดอายุใน 30 วันและยังใช้ไม่ครบ — โทรชวนลูกค้ามาใช้ (hideEmpty = ไม่มีก็ไม่แสดงหัวข้อ) */
export default function ExpiringPackages({ hideEmpty = false }) {
  const { data, error, reload } = useApi('/packages/expiring');
  if (hideEmpty && !data?.length) return null;
  return (
    <section className="card" aria-labelledby="expiring-h">
      <h2 id="expiring-h" className="mb-2 font-semibold">🎁 แพ็กเกจใกล้หมดอายุ {data?.length > 0 && <span className="text-sm font-normal text-stone-600">({data.length} ใบ)</span>}</h2>
      {!data ? <Spinner error={error} onRetry={reload} /> : data.length === 0 ? <Empty>ไม่มีแพ็กเกจที่จะหมดอายุใน 30 วัน</Empty> : (
        <ul className="max-h-96 divide-y divide-stone-100 overflow-y-auto text-sm">
          {data.map((p) => (
            <li key={p.customer_voucher_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><Link className="font-medium hover:underline" to={`/customers/${p.customer_id}`}>{p.customer_name}</Link>
                <span className="block text-xs text-stone-600">{p.voucher_name} · {p.service_name} เหลือ {Number(p.remaining_treatments)} ครั้ง</span></span>
              <span className="text-right"><span className={`badge ${p.days_left <= 7 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-900'}`} title={date(p.expired_at)}>{left(p.days_left)}</span>
                <a className="ml-2 text-stone-700 underline" href={`tel:${p.phone}`}>{p.phone}</a></span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
