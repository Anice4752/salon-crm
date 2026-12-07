import { useApi } from '../../lib/hooks.js';
import { baht, date } from '../../lib/format.js';
import { Empty, PageHeader, Spinner } from '../../components/ui.jsx';

export default function MyWork() {
  const { data, error, reload } = useApi('/my-work');
  if (!data) return <Spinner error={error} onRetry={reload} />;
  return (
    <>
      <PageHeader title="ยอดงานของฉัน" subtitle={`ตั้งแต่ ${date(data.from)} · ค่าคอมมิชชัน ${data.commission_rate * 100}% ของค่าบริการ`} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="card"><div className="text-sm text-stone-500">ยอดค่าบริการ</div><div className="text-2xl font-bold">{baht(data.service_revenue)}</div></div>
        <div className="card"><div className="text-sm text-stone-500">ค่าคอมมิชชันโดยประมาณ</div><div className="text-2xl font-bold text-emerald-600">{baht(data.commission)}</div></div>
      </div>
      <div className="card overflow-x-auto p-0">
        {data.days.length === 0 ? <Empty>ยังไม่มียอดในเดือนนี้</Empty> : (
          <table className="table"><thead><tr><th scope="col">วันที่</th><th scope="col" className="text-right">จำนวนบริการ</th><th scope="col" className="text-right">ค่าบริการ</th><th scope="col" className="text-right">ขายสินค้า</th></tr></thead>
            <tbody>{data.days.map((d) => <tr key={d.day}><td>{date(d.day)}</td><td className="text-right">{d.services}</td><td className="text-right">{baht(d.service_revenue)}</td><td className="text-right">{baht(d.product_revenue)}</td></tr>)}</tbody></table>
        )}
      </div>
    </>
  );
}
