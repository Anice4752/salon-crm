import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { minutes } from '../../lib/format.js';
import CustomerPicker from '../../components/CustomerPicker.jsx';
import { firstMissing } from '../../lib/missing.js';
import { AllergyTag, BirthdayTag, ErrorText, Field, FieldGroup, Modal, PageHeader, Spinner, useDialog, useToast, WhyDisabled } from '../../components/ui.jsx';

const STYLE = {
  FREE: 'border-emerald-300 bg-emerald-50 hover:bg-emerald-100',
  BUSY: 'border-brand-300 bg-brand-50 hover:bg-brand-100',
  RESERVED: 'border-amber-300 bg-amber-50 hover:bg-amber-100',
};
const LABEL = { FREE: 'ว่าง', BUSY: 'กำลังบริการ', RESERVED: 'จอง' };

export default function Tables() {
  // FR-13: Polling ทุก 5 วินาที
  const { data, error, reload } = useApi('/tables', { intervalMs: 5000 });
  const [picked, setPicked] = useState(null);
  const nav = useNavigate();

  if (!data) return <Spinner error={error} onRetry={reload} />;
  const counts = (data || []).reduce((a, t) => ({ ...a, [t.status]: (a[t.status] || 0) + 1 }), {});

  return (
    <>
      <PageHeader title="สถานะโต๊ะ" subtitle={`ว่าง ${counts.FREE || 0} · กำลังบริการ ${counts.BUSY || 0} · จอง ${counts.RESERVED || 0} (อัปเดตอัตโนมัติทุก 5 วินาที)`} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {data?.map((t) => (
          <button key={t.table_number} onClick={() => (t.status === 'BUSY' ? nav(`/sessions/${t.session_id}`) : setPicked(t))}
            className={`min-h-36 rounded-2xl border-2 p-4 text-left transition ${STYLE[t.status]}`}>
            <div className="flex items-center justify-between">
              <span><span className="text-2xl font-bold">{t.table_number}</span>{t.display_name && <span className="ml-2 text-sm text-stone-600">{t.display_name}</span>}</span>
              <span className="badge bg-white/70">{LABEL[t.status]}</span>
            </div>
            {t.status === 'BUSY' && (
              <div className="mt-3 space-y-1 text-sm">
                <div className="font-semibold">{t.customer_name} {t.has_allergy && <AllergyTag />} <BirthdayTag today={t.birthday_today} month={t.birthday_month} /></div>
                <div className="text-stone-600">ช่าง: {t.staff_name}</div>
                <div className="text-stone-600">⏱ {minutes(t.elapsed_minutes)}</div>
              </div>
            )}
            {t.status === 'RESERVED' && <div className="mt-3 text-sm text-amber-800">{t.reserved_note || 'จองไว้'}</div>}
            {t.status === 'FREE' && <div className="mt-6 text-sm text-emerald-700">แตะเพื่อเปิด Session</div>}
            {t.next_appointment && <div className="mt-2 text-xs font-semibold text-sky-800">นัดถัดไป {t.next_appointment.time} {t.next_appointment.customer_name}</div>}
          </button>
        ))}
      </div>
      <OpenSessionModal table={picked} onClose={() => setPicked(null)} onChanged={reload} />
    </>
  );
}

function OpenSessionModal({ table, onClose, onChanged }) {
  const { user } = useAuth();
  const staff = useApi(table ? '/staff' : null);
  const [customer, setCustomer] = useState(null);
  const [staffId, setStaffId] = useState('');
  const [note, setNote] = useState('');
  const [pickerDirty, setPickerDirty] = useState(false);
  const [err, setErr] = useState(null);
  const nav = useNavigate();
  const toast = useToast();

  const close = () => { setCustomer(null); setErr(null); setNote(''); onClose(); };
  const [busy, run] = useBusy();
  const open = async () => {
    setErr(null);
    try {
      const s = await api('/sessions', { method: 'POST', body: { table_number: table.table_number, customer_id: customer.customer_id, staff_id: Number(staffId || user.sub) } });
      // โต๊ะมีนัดของลูกค้าคนอื่นใกล้ถึงเวลา → เตือน (เปิดได้ตามปกติ)
      toast(s.warning || `เปิด Session โต๊ะ ${table.table_number} แล้ว`, s.warning ? 'warning' : undefined);
      close(); nav(`/sessions/${s.session_id}`);
    } catch (e) { setErr(e); }
  };
  const { confirm } = useDialog();
  const reserve = async (is_reserved) => {
    if (!is_reserved && !(await confirm({ title: `ยกเลิกการจองโต๊ะ ${table.table_number}?`, message: table.reserved_note ? `การจอง: ${table.reserved_note}` : 'โต๊ะจะกลับเป็นว่าง', okText: 'ยกเลิกการจอง', cancelText: 'ไม่ยกเลิก', danger: true }))) return;
    try { await api(`/tables/${table.table_number}/reserve`, { method: 'PUT', body: { is_reserved, reserved_note: note } }); onChanged(); close(); } catch (e) { setErr(e); }
  };

  return (
    <Modal open={Boolean(table)} title={`โต๊ะ ${table?.table_number || ''}`} onClose={close} dirty={Boolean(customer || note.trim() || pickerDirty)}>
      <div className="space-y-4">
        {table?.next_appointment && <p role="note" className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">โต๊ะนี้มีนัด {table.next_appointment.time} {table.next_appointment.customer_name}</p>}
        {table?.status === 'RESERVED' && <p role="note" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">โต๊ะนี้จองไว้: <b>{table.reserved_note || 'ไม่ได้ระบุชื่อ'}</b> — ถ้าเปิดโต๊ะ การจองนี้จะถูกลบ</p>}
        <FieldGroup label="ลูกค้า"><CustomerPicker value={customer} onChange={setCustomer} onDirtyChange={setPickerDirty} /></FieldGroup>
        <Field label="ช่างผู้รับผิดชอบ">
          <select className="input" value={staffId || user.sub} onChange={(e) => setStaffId(e.target.value)}>
            {staff.data?.map((s) => <option key={s.staff_id} value={s.staff_id}>{s.staff_name}</option>)}
          </select>
        </Field>
        <ErrorText error={err} />
        <div>
          <button className="btn-primary btn-lg w-full" disabled={busy || !customer} onClick={() => run(open)}>{busy ? 'กำลังบันทึก…' : 'เปิด Session บริการ'}</button>
          <WhyDisabled reason={firstMissing([[customer, 'ค้นหาแล้วแตะชื่อลูกค้าในรายการก่อน จึงจะเปิด Session ได้']])} />
        </div>
        <div className="border-t border-stone-100 pt-3">
          {table?.status === 'RESERVED' ? (
            <button className="btn-secondary w-full" onClick={() => reserve(false)}>ยกเลิกการจองโต๊ะ</button>
          ) : (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); reserve(true); }}>
              <input className="input" aria-label="หมายเหตุการจอง" placeholder="หมายเหตุการจอง เช่น คุณเอ 14:00" value={note} onChange={(e) => setNote(e.target.value)} />
              <button type="submit" className="btn-secondary shrink-0">จองโต๊ะ</button>
            </form>
          )}
        </div>
      </div>
    </Modal>
  );
}
