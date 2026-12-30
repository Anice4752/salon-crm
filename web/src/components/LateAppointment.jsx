import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useBusy } from '../lib/hooks.js';
import { time, today } from '../lib/format.js';
import { firstMissing } from '../lib/missing.js';
import { lateLevel, lateText } from '../lib/late.js';
import { ErrorText, Field, Modal, useToast, WhyDisabled } from './ui.jsx';

export function LateBadge({ minutes }) {
  const level = lateLevel(minutes);
  if (!level) return null;
  return <span className={`badge ${level === 'late' ? 'bg-orange-100 text-orange-900' : 'bg-red-100 text-red-800'}`}>{lateText(minutes)}</span>;
}

export function CallLink({ phone, className = '' }) {
  if (!phone) return null;
  return <a href={`tel:${phone}`} className={`font-medium text-sky-800 underline underline-offset-2 ${className}`}>📞 โทร {phone}</a>;
}

/** เวลาถัดไปที่ลงตัวครึ่งชั่วโมง (ค่าเริ่มต้นของการเลื่อน/จองโต๊ะ) */
export const nextHalfHour = () => new Date(Math.ceil((Date.now() + 60000) / 1800000) * 1800000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** ลูกค้ายังไม่มา: รอต่อ / เลื่อนเวลา / ไม่มาตามนัด — late = { appointment, mode: 'choose' | 'move' } หรือ null */
export function LateDialog({ late, onClose, onChanged }) {
  const a = late?.appointment;
  const [mode, setMode] = useState('choose');
  const [f, setF] = useState({ date: '', time: '' });
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const toast = useToast();
  useEffect(() => {
    if (late) { setMode(late.mode || 'choose'); setF({ date: today(), time: nextHalfHour() }); setErr(null); }
  }, [late]);
  const patch = (body, done) => run(async () => {
    setErr(null);
    try {
      const r = await api(`/appointments/${a.appointment_id}`, { method: 'PATCH', body });
      toast(r.warning ? `${done} — ${r.warning}` : done, r.warning ? 'warning' : undefined);
      onClose(); onChanged();
    } catch (e) { setErr(e); }
  });
  return (
    <Modal open={Boolean(late)} title={mode === 'move' ? 'เลื่อนเวลานัด' : 'ลูกค้ายังไม่มา'} onClose={onClose}>
      {a && (
        <div className="space-y-4">
          <div>
            <div className="font-semibold">{a.customer_name} <LateBadge minutes={a.late_minutes} /></div>
            <div className="text-sm text-stone-700">นัด {time(a.appointment_time)} · {a.services?.length ? a.services.join(', ') : (a.service_name || 'ไม่ระบุบริการ')}</div>
            <CallLink phone={a.phone} className="mt-2 inline-block py-2" />
          </div>
          {mode === 'choose' ? (
            <div className="space-y-2">
              <button type="button" className="btn-secondary btn-lg w-full" onClick={onClose}>รอต่อ</button>
              <button type="button" className="btn-secondary btn-lg w-full" onClick={() => setMode('move')}>เลื่อนเวลา</button>
              <button type="button" className="btn-danger btn-lg w-full" disabled={busy} onClick={() => patch({ status: 'NO_SHOW' }, 'บันทึกว่าไม่มาตามนัดแล้ว')}>ไม่มาตามนัด</button>
              <p className="text-xs text-stone-600">กด “ไม่มาตามนัด” แล้วคิวนี้จะว่างให้คนอื่นจอง และจดไว้ในประวัติลูกค้า ถ้าลูกค้ามาทีหลังวันนี้ยังเปิดโต๊ะให้ได้ · ถ้าไม่กดอะไร ระบบจะปิดนัดให้เองเมื่อเลยช่วงนัด</p>
            </div>
          ) : (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); patch({ appointment_time: `${f.date}T${f.time}:00` }, 'เลื่อนนัดแล้ว'); }}>
              <div className="grid grid-cols-2 gap-3">
                <Field label="วันที่ใหม่"><input type="date" className="input" min={today()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
                <Field label="เวลาใหม่"><input type="time" className="input" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
              </div>
              <button type="submit" className="btn-primary btn-lg w-full" disabled={busy || !f.date || !f.time}>บันทึกเวลาใหม่</button>
              <WhyDisabled reason={firstMissing([[f.date, 'เลือกวันที่ก่อน'], [f.time, 'ใส่เวลาก่อน']])} />
            </form>
          )}
          <ErrorText error={err} />
        </div>
      )}
    </Modal>
  );
}
