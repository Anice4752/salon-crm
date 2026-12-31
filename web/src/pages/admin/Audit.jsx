import { useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { dateTime, today } from '../../lib/format.js';
import { Empty, PageHeader, Spinner } from '../../components/ui.jsx';
import { rangeError } from '../../lib/date-range.js';
import { actionLabel, actorName } from '../../lib/audit-labels.js';

export default function Audit() {
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [action, setAction] = useState('');
  const bad = rangeError(from, to);
  const { data, error, reload } = useApi(bad ? null : `/audit-logs?from=${from}&to=${to}${action ? `&action=${action}` : ''}`);
  const actions = useApi('/audit-logs/actions'); // ทุก action ที่มีอยู่จริงใน log
  const [open, setOpen] = useState(null);
  return (
    <>
      <PageHeader title="Audit Log" subtitle="ใครทำอะไร เมื่อไหร่ (แก้ไขไม่ได้) — เลือก “ถอยบิล” เพื่อดูรายงานการถอยบิล"
        actions={<><select aria-label="กรองตามการกระทำ" className="input w-auto" value={action} onChange={(e) => setAction(e.target.value)}><option value="">ทุกการกระทำ</option>{actions.data?.map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}</select>
          <input type="date" aria-label="ตั้งแต่วันที่" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /><input type="date" aria-label="ถึงวันที่" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></>} />
      {!bad && !data && <Spinner error={error} onRetry={reload} />}
      <div className="card overflow-x-auto p-0">
        {bad || data?.length === 0 ? <Empty>{bad || 'ไม่มีรายการ'}</Empty> : (
          <table className="table table-actions"><thead><tr><th scope="col">เวลา</th><th scope="col">พนักงาน</th><th scope="col">Action</th><th scope="col">เป้าหมาย</th><th scope="col">IP</th><th scope="col"><span className="sr-only">จัดการ</span></th></tr></thead>
            <tbody>{data?.map((a) => (
              <tr key={a.audit_id}>
                <td className="whitespace-nowrap">{dateTime(a.acted_at)}</td><td>{actorName(a)}</td><td><div>{actionLabel(a.action)}</div><code className="text-xs text-stone-600">{a.action}</code></td>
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
