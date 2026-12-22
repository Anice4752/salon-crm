import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { searchState } from '../lib/search.js';
import { useBusy } from '../lib/hooks.js';
import { formDirty } from '../lib/draft.js';
import { AllergyBanner, ErrorText, Field } from './ui.jsx';

/** ค้นหาลูกค้าด้วยเบอร์โทร/ชื่อ (FR-10) และแสดงประวัติแพ้ทันที — ถ้าไม่พบ สร้างใหม่ได้
 *  onDirtyChange(true/false): ฟอร์มลูกค้าใหม่มีข้อมูลที่ยังไม่บันทึกไหม (ให้กล่องที่ครอบอยู่ถามก่อนปิด) */
export default function CustomerPicker({ value, onChange, onDirtyChange }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [resultFor, setResultFor] = useState(null);
  const [searchErr, setSearchErr] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, run] = useBusy();
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState({ customer_name: '', phone: '', allergies: '' });
  const [newBase, setNewBase] = useState(null); // ค่าตอนเปิดฟอร์มลูกค้าใหม่ (เติมจากคำค้น) ไว้เทียบว่าพิมพ์เพิ่มไหม
  const [err, setErr] = useState(null);
  const newDirty = creating && formDirty(newBase, f);
  useEffect(() => { onDirtyChange?.(newDirty); }, [newDirty]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onDirtyChange?.(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setList([]); setResultFor(null); return undefined; }
    let alive = true;
    const t = setTimeout(() => api(`/customers?q=${encodeURIComponent(term)}`)
      .then((r) => { if (alive) { setList(r); setSearchErr(null); setResultFor(term); } })
      .catch((e) => { if (alive) { setList([]); setSearchErr(e); setResultFor(term); } }), 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);

  if (value) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-lg border border-brand-200 bg-brand-50 p-3">
          <div><div className="font-semibold">{value.customer_name}</div><div className="text-sm text-stone-500">{value.phone}</div></div>
          <button type="button" className="btn-link underline" onClick={() => onChange(null)}>เปลี่ยน</button>
        </div>
        <AllergyBanner allergies={value.allergy_alert ?? value.allergies} />
      </div>
    );
  }

  if (creating) {
    const save = async () => {
      setErr(null);
      try { onChange(await api('/customers', { method: 'POST', body: f })); setCreating(false); } catch (e) {
        // เบอร์ซ้ำ: กลับไปหน้าค้นหาด้วยเบอร์นั้น ให้เลือกลูกค้าเดิม (พร้อมคำเตือนแพ้สาร) แทนการสร้างซ้ำ
        if (e.status === 409) { setCreating(false); setQ(f.phone); setNotice('เบอร์นี้มีในระบบแล้ว — เลือกลูกค้าจากรายการด้านล่าง'); return; }
        setErr(e);
      }
    };
    return (
      <div className="space-y-3 rounded-lg border border-stone-200 p-3">
        <div className="font-medium">ลงทะเบียนลูกค้าใหม่</div>
        <Field label="ชื่อ-นามสกุล"><input className="input" value={f.customer_name} onChange={(e) => setF({ ...f, customer_name: e.target.value })} /></Field>
        <Field label="เบอร์โทร"><input className="input" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="ประวัติแพ้สารเคมี" hint="ถ้าไม่แพ้ ไม่ต้องกรอก"><textarea className="input" rows={2} value={f.allergies} onChange={(e) => setF({ ...f, allergies: e.target.value })} /></Field>
        <ErrorText error={err} />
        <div className="flex gap-2"><button type="button" className="btn-primary" disabled={busy} onClick={() => run(save)}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button><button type="button" className="btn-secondary" onClick={() => setCreating(false)}>ยกเลิก</button></div>
      </div>
    );
  }

  const state = searchState({ q, resultFor, list, error: searchErr });
  return (
    <div className="space-y-2">
      {notice && <div className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800" role="status">{notice}</div>}
      <input className="input" autoFocus aria-label="ค้นหาลูกค้า" placeholder="เบอร์โทร (หรือ 4 ตัวท้าย) หรือชื่อ…" inputMode="search" value={q} onChange={(e) => { setQ(e.target.value); setNotice(''); }} />
      <div className="max-h-64 space-y-1 overflow-y-auto">
        {state === 'results' && <div className="px-1 text-xs text-stone-600">แตะชื่อเพื่อเลือกลูกค้า</div>}
        {state === 'results' && list.map((c) => (
          <button type="button" key={c.customer_id} onClick={() => { document.activeElement?.blur?.(); onChange(c); }}
            className="flex min-h-11 w-full items-center justify-between rounded-lg border border-stone-200 p-2 text-left hover:bg-stone-50">
            <span><b>{c.customer_name}</b> <span className="text-sm text-stone-500">{c.phone}</span></span>
            {c.has_allergy && <span className="badge bg-red-100 text-red-700">⚠️ แพ้สาร</span>}
          </button>
        ))}
        {state === 'idle' && q.trim().length > 0 && <div className="p-2 text-sm text-stone-600">พิมพ์อย่างน้อย 2 ตัวอักษร</div>}
        {state === 'searching' && <div className="p-2 text-sm text-stone-600" role="status">กำลังค้นหา…</div>}
        {state === 'empty' && <div className="p-2 text-sm text-stone-500">ไม่พบลูกค้า “{q.trim()}” — ตรวจสอบตัวสะกด/เบอร์อีกครั้ง หรือเพิ่มเป็นลูกค้าใหม่</div>}
        {state === 'error' && <div className="p-2 text-sm text-red-600" role="alert">ค้นหาไม่สำเร็จ: {searchErr?.message} — ยังไม่ควรสร้างลูกค้าใหม่จนกว่าจะค้นหาได้ เพื่อกันข้อมูลซ้ำ</div>}
      </div>
      <button type="button" className="btn-link underline" disabled={state === 'searching' || state === 'error'}
        onClick={() => { const t = q.trim(), digits = /^\d+$/.test(t); const start = { customer_name: digits ? '' : t, phone: digits ? t : '', allergies: '' }; setCreating(true); setF(start); setNewBase(start); setErr(null); }}>+ ลูกค้าใหม่</button>
    </div>
  );
}
