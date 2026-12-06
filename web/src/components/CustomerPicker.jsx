import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { AllergyBanner, ErrorText, Field } from './ui.jsx';

/** ค้นหาลูกค้าด้วยเบอร์โทร/ชื่อ (FR-10) และแสดงประวัติแพ้ทันที — ถ้าไม่พบ สร้างใหม่ได้ */
export default function CustomerPicker({ value, onChange }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState({ customer_name: '', phone: '', allergies: '' });
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (q.trim().length < 2) { setList([]); return undefined; }
    const t = setTimeout(() => api(`/customers?q=${encodeURIComponent(q)}`).then(setList).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q]);

  if (value) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-lg border border-brand-200 bg-brand-50 p-3">
          <div><div className="font-semibold">{value.customer_name}</div><div className="text-sm text-stone-500">{value.phone}</div></div>
          <button type="button" className="text-sm text-brand-600 underline" onClick={() => onChange(null)}>เปลี่ยน</button>
        </div>
        <AllergyBanner allergies={value.allergies} />
      </div>
    );
  }

  if (creating) {
    const save = async () => {
      setErr(null);
      try { onChange(await api('/customers', { method: 'POST', body: f })); setCreating(false); } catch (e) { setErr(e); }
    };
    return (
      <div className="space-y-3 rounded-lg border border-stone-200 p-3">
        <div className="font-medium">ลงทะเบียนลูกค้าใหม่</div>
        <Field label="ชื่อ-นามสกุล"><input className="input" value={f.customer_name} onChange={(e) => setF({ ...f, customer_name: e.target.value })} /></Field>
        <Field label="เบอร์โทร"><input className="input" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="ประวัติแพ้สารเคมี (ถ้ามี)"><textarea className="input" rows={2} value={f.allergies} onChange={(e) => setF({ ...f, allergies: e.target.value })} /></Field>
        <ErrorText error={err} />
        <div className="flex gap-2"><button type="button" className="btn-primary" onClick={save}>บันทึก</button><button type="button" className="btn-secondary" onClick={() => setCreating(false)}>ยกเลิก</button></div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <input className="input" autoFocus placeholder="ค้นหาด้วยเบอร์โทรหรือชื่อ…" inputMode="search" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="max-h-64 space-y-1 overflow-y-auto">
        {list.map((c) => (
          <button type="button" key={c.customer_id} onClick={() => onChange(c)}
            className="flex w-full items-center justify-between rounded-lg border border-stone-200 p-2 text-left hover:bg-stone-50">
            <span><b>{c.customer_name}</b> <span className="text-sm text-stone-500">{c.phone}</span></span>
            {c.has_allergy && <span className="badge bg-red-100 text-red-700">⚠️ แพ้สาร</span>}
          </button>
        ))}
        {q.length >= 2 && list.length === 0 && <div className="p-2 text-sm text-stone-400">ไม่พบลูกค้า</div>}
      </div>
      <button type="button" className="text-sm text-brand-600 underline" onClick={() => { setCreating(true); setF({ ...f, phone: /^\d+$/.test(q) ? q : '' }); }}>+ ลูกค้าใหม่</button>
    </div>
  );
}
