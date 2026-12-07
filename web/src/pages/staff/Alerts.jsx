import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { dateTime, qty } from '../../lib/format.js';
import { Empty, PageHeader, Spinner } from '../../components/ui.jsx';

export default function Alerts() {
  const { data, error, reload } = useApi('/alerts?all=1');
  const markAll = async () => { await api('/alerts/read', { method: 'POST', body: {} }); reload(); };
  return (
    <>
      <PageHeader title="แจ้งเตือนสต๊อก" actions={<button className="btn-secondary" onClick={markAll}>อ่านทั้งหมดแล้ว</button>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="space-y-2">
        {data?.length === 0 && <Empty>ไม่มีการแจ้งเตือน</Empty>}
        {data?.map((a) => (
          <div key={a.alert_id} className={`card flex items-center justify-between ${a.is_read ? 'opacity-60' : ''} ${a.level === 'CRITICAL' ? 'border-red-300' : 'border-amber-300'}`}>
            <div>
              <div className="font-semibold">{a.level === 'CRITICAL' ? '⛔ สต๊อกหมด' : '⚠️ สต๊อกใกล้หมด'}: {a.product_name}</div>
              <div className="text-sm text-stone-500">ตอนแจ้ง {qty(a.stock_at, a.unit)} (เกณฑ์ {qty(a.threshold, a.unit)}) · ตอนนี้ {qty(a.current_stock, a.unit)} {a.line_sent && '· ส่ง LINE แล้ว'}</div>
            </div>
            <div className="text-xs text-stone-400">{dateTime(a.created_at)}</div>
          </div>
        ))}
      </div>
    </>
  );
}
