import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { ErrorText, PageHeader, Spinner } from '../../components/ui.jsx';

export default function TablesAdmin() {
  const { data, error, reload } = useApi('/tables/all');
  const [no, setNo] = useState('');
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const add = async () => { setErr(null); try { await api('/tables', { method: 'POST', body: { table_number: no } }); setNo(''); reload(); } catch (e) { setErr(e); } };
  const toggle = async (t) => { await api(`/tables/${t.table_number}`, { method: 'PUT', body: { is_active: !t.is_active } }); reload(); };
  return (
    <>
      <PageHeader title="โต๊ะบริการ" />
      <div className="card mb-4 flex max-w-md gap-2"><input className="input" placeholder="เช่น T07" value={no} onChange={(e) => setNo(e.target.value)} /><button className="btn-primary shrink-0" disabled={busy || !no} onClick={() => run(add)}>{busy ? 'กำลังบันทึก…' : 'เพิ่มโต๊ะ'}</button></div>
      <ErrorText error={err} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {data?.map((t) => (
          <button key={t.table_number} onClick={() => toggle(t)} className={`card text-center ${t.is_active ? '' : 'opacity-40'}`}>
            <div className="text-xl font-bold">{t.table_number}</div><div className="text-xs">{t.is_active ? 'ใช้งาน' : 'ปิด'}</div>
          </button>
        ))}
      </div>
    </>
  );
}
