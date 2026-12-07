import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { ErrorText, PageHeader, Spinner, useDialog } from '../../components/ui.jsx';

export default function TablesAdmin() {
  const { data, error, reload } = useApi('/tables/all');
  const [no, setNo] = useState('');
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const add = async () => { setErr(null); try { await api('/tables', { method: 'POST', body: { table_number: no } }); setNo(''); reload(); } catch (e) { setErr(e); } };
  const { confirm } = useDialog();
  const toggle = async (t) => {
    const ok = await confirm({ title: t.is_active ? `ปิดใช้งานโต๊ะ ${t.table_number}?` : `เปิดใช้งานโต๊ะ ${t.table_number}?`, message: t.is_active ? 'โต๊ะนี้จะไม่แสดงในหน้าสถานะโต๊ะ เปิดคืนได้ภายหลัง' : 'โต๊ะนี้จะกลับมาแสดงในหน้าสถานะโต๊ะ', okText: t.is_active ? 'ปิดใช้งาน' : 'เปิดใช้งาน', danger: t.is_active });
    if (!ok) return;
    await api(`/tables/${t.table_number}`, { method: 'PUT', body: { is_active: !t.is_active } }); reload(); };
  return (
    <>
      <PageHeader title="โต๊ะบริการ" />
      <form className="card mb-4 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); if (no) run(add); }}><input className="input" aria-label="เลขโต๊ะใหม่" placeholder="เช่น T07" value={no} onChange={(e) => setNo(e.target.value)} /><button type="submit" className="btn-primary shrink-0" disabled={busy || !no}>{busy ? 'กำลังบันทึก…' : 'เพิ่มโต๊ะ'}</button></form>
      <ErrorText error={err} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {data?.map((t) => (
          <button key={t.table_number} onClick={() => toggle(t)} aria-pressed={t.is_active} aria-label={`โต๊ะ ${t.table_number} ${t.is_active ? 'ใช้งานอยู่' : 'ปิดอยู่'} กดเพื่อ${t.is_active ? 'ปิด' : 'เปิด'}ใช้งาน`}
            className={`card text-center ${t.is_active ? '' : 'border-dashed bg-stone-100 text-stone-600'}`}>
            <div className="text-xl font-bold">{t.table_number}</div><div className={`text-xs ${t.is_active ? 'text-emerald-700' : 'font-semibold'}`}>{t.is_active ? 'ใช้งาน' : 'ปิด'}</div>
          </button>
        ))}
      </div>
    </>
  );
}
