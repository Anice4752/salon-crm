import { useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { dateTime, today } from '../../lib/format.js';
import { Empty, PageHeader, Spinner } from '../../components/ui.jsx';

const ACTIONS = ['', 'LOGIN', 'VOID_ORDER', 'CONFIRM_PAYMENT', 'ADJUST_STOCK', 'REVERSE_LINE', 'UPDATE_CUSTOMER', 'UPDATE_PRESET', 'UPDATE_STAFF', 'ACCOUNT_LOCKED', 'SELL_VOUCHER', 'OPEN_SESSION', 'CANCEL_SESSION'];

export default function Audit() {
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [action, setAction] = useState('');
  const { data, error, reload } = useApi(`/audit-logs?from=${from}&to=${to}${action ? `&action=${action}` : ''}`);
  const [open, setOpen] = useState(null);
  return (
    <>
      <PageHeader title="Audit Log" subtitle="ใครทำอะไร เมื่อไหร่ (แก้ไขไม่ได้) — เลือก VOID_ORDER เพื่อดูรายงานการถอยบิล"
        actions={<><select aria-label="กรองตามการกระทำ" className="input w-auto" value={action} onChange={(e) => setAction(e.target.value)}>{ACTIONS.map((a) => <option key={a} value={a}>{a || 'ทุก action'}</option>)}</select>
          <input type="date" aria-label="ตั้งแต่วันที่" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /><input type="date" aria-label="ถึงวันที่" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="card overflow-x-auto p-0">
        {data?.length === 0 ? <Empty>ไม่มีรายการ</Empty> : (
          <table className="table table-actions"><thead><tr><th scope="col">เวลา</th><th scope="col">พนักงาน</th><th scope="col">Action</th><th scope="col">เป้าหมาย</th><th scope="col">IP</th><th scope="col"><span className="sr-only">จัดการ</span></th></tr></thead>
            <tbody>{data?.map((a) => (
              <tr key={a.audit_id}>
                <td className="whitespace-nowrap">{dateTime(a.acted_at)}</td><td>{a.staff_name || '-'}</td><td><code className="text-xs">{a.action}</code></td>
                <td>{a.target_type} #{a.target_id}</td><td className="text-xs text-stone-600">{a.ip_address}</td>
                <td>{(a.old_value || a.new_value) && <button className="btn-link" onClick={() => setOpen(open === a.audit_id ? null : a.audit_id)}>รายละเอียด</button>}
                  {open === a.audit_id && <pre className="mt-1 max-w-md overflow-auto rounded bg-stone-50 p-2 text-xs">{JSON.stringify({ before: a.old_value, after: a.new_value }, null, 2)}</pre>}</td>
              </tr>
            ))}</tbody></table>
        )}
      </div>
    </>
  );
}
