import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { minutes, time, today } from '../../lib/format.js';
import { arrivals, lateLevel, withoutTable } from '../../lib/late.js';
import { CallLink, LateBadge, LateDialog, nextHalfHour } from '../../components/LateAppointment.jsx';
import { CHOOSE_STYLIST, StylistSelect, useAskStylist } from '../../components/StylistSelect.jsx';
import { defaultStylist } from '../../lib/stylist.js';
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
  const appts = useApi(`/appointments?date=${today()}`, { intervalMs: 15000 });
  const noTable = withoutTable(appts.data);
  const [picked, setPicked] = useState(null);
  const nav = useNavigate();
  const [params] = useSearchParams();
  const forId = params.get('customer'); // มาจากปุ่ม "เปิดโต๊ะ" ในหน้าลูกค้า: เลือกลูกค้าไว้ให้แล้ว
  const forCustomer = useApi(forId ? `/customers/${forId}` : null).data;

  if (!data) return <Spinner error={error} onRetry={reload} />;
  const counts = (data || []).reduce((a, t) => ({ ...a, [t.status]: (a[t.status] || 0) + 1 }), {});

  return (
    <>
      <PageHeader title="สถานะโต๊ะ" subtitle={`ว่าง ${counts.FREE || 0} · กำลังบริการ ${counts.BUSY || 0} · จอง ${counts.RESERVED || 0} (อัปเดตอัตโนมัติทุก 5 วินาที)`} />
      {forId && forCustomer && (
        <p role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-brand-300 bg-brand-50 p-3 text-sm"><span>เปิดโต๊ะให้ <b>{forCustomer.customer_name}</b> — แตะโต๊ะที่ว่าง</span><Link className="btn-link underline" to="/tables">ยกเลิก</Link></p>
      )}
      {noTable.length > 0 && (
        <section aria-label="นัดวันนี้ที่ยังไม่จัดโต๊ะ" className="mb-4 rounded-2xl border-2 border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
          <div className="flex flex-wrap items-center justify-between gap-2"><b>นัดวันนี้ที่ยังไม่จัดโต๊ะ {noTable.length} คิว</b><Link className="btn-link underline" to="/appointments">ไปจัดโต๊ะที่คิวนัดหมาย</Link></div>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">{noTable.map((a) => <li key={a.appointment_id}>{time(a.appointment_time)} {a.customer_name} <LateBadge minutes={a.late_minutes} /></li>)}</ul>
        </section>
      )}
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
            {t.status === 'RESERVED' && (
              <div className="mt-3 space-y-1 text-sm text-amber-900">
                {t.next_appointment?.due && <><div className="font-semibold">{t.next_appointment.customer_name}</div><div>จองไว้ {t.next_appointment.time} น.</div></>}
                {t.is_reserved && <div>{t.reserved_note || 'จองไว้ (ไม่ได้ระบุชื่อ)'}</div>}
              </div>
            )}
            {t.status === 'FREE' && <div className="mt-6 text-sm text-emerald-700">แตะเพื่อเปิด Session</div>}
            {t.late_appointment && (
              <div className={`mt-2 rounded-lg px-2 py-1 text-xs font-semibold ${lateLevel(t.late_appointment.late_minutes) === 'overdue' ? 'bg-red-100 text-red-800' : 'bg-orange-100 text-orange-900'}`}>
                {t.status === 'RESERVED' && t.next_appointment?.due && t.next_appointment.appointment_id === t.late_appointment.appointment_id ? '' : `นัด ${t.late_appointment.time} ${t.late_appointment.customer_name} · `}สาย {minutes(t.late_appointment.late_minutes)}
              </div>
            )}
            {t.next_appointment && !(t.status === 'RESERVED' && t.next_appointment.due) && t.next_appointment.appointment_id !== t.late_appointment?.appointment_id && <div className="mt-2 text-xs font-semibold text-sky-800">นัดถัดไป {t.next_appointment.time} {t.next_appointment.customer_name}</div>}
          </button>
        ))}
      </div>
      <OpenSessionModal table={picked} preset={forId ? forCustomer : null} onClose={() => setPicked(null)} onChanged={() => { reload(); appts.reload(); }} />
    </>
  );
}

function OpenSessionModal({ table, preset, onClose, onChanged }) {
  const { user } = useAuth();
  const staff = useApi(table ? '/staff?active=1' : null);
  const appts = useApi(table ? `/appointments?date=${today()}` : null);
  const booked = arrivals(appts.data, table?.table_number);
  const [late, setLate] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [staffId, setStaffId] = useState('');
  const [bookTime, setBookTime] = useState('');
  const [pickerDirty, setPickerDirty] = useState(false);
  const [err, setErr] = useState(null);
  const nav = useNavigate();
  const toast = useToast();

  useEffect(() => { if (table) { setBookTime(nextHalfHour()); if (preset) setCustomer(preset); } }, [table]); // eslint-disable-line react-hooks/exhaustive-deps
  const askStylist = useAskStylist();
  const stylist = staffId || defaultStylist(user);
  const close = () => { setCustomer(null); setStaffId(''); setErr(null); onClose(); };
  const [busy, run] = useBusy();
  /** a = นัดของลูกค้าที่มาแล้ว (กดปุ่มเดียว); ไม่มี = ลูกค้าที่เลือกเอง */
  const open = async (a) => {
    setErr(null);
    // ช่าง: ที่เลือกเอง → ช่างของนัด → ช่างที่ล็อกอินอยู่; เครื่องหน้าร้าน (ผู้ดูแล) กับนัดที่ไม่ระบุช่าง = ถาม
    const chosen = Number(a ? staffId || defaultStylist(user, a.staff_id, staff.data) : stylist)
      || await askStylist({ title: `ใครดูแล ${a.customer_name}?`, message: 'ยอดงานและค่าคอมมิชชันเป็นของช่างที่เลือก', okText: 'เปิดโต๊ะ' });
    if (!chosen) return;
    try {
      const s = await api('/sessions', { method: 'POST', body: { table_number: table.table_number, staff_id: chosen, ...(a ? { customer_id: a.customer_id, appointment_id: a.appointment_id } : { customer_id: customer.customer_id }) } });
      // โต๊ะมีนัดของลูกค้าคนอื่นใกล้ถึงเวลา → เตือน (เปิดได้ตามปกติ)
      toast(s.warning || `เปิด Session โต๊ะ ${table.table_number} แล้ว`, s.warning ? 'warning' : undefined);
      close(); nav(`/sessions/${s.session_id}`);
    } catch (e) { setErr(e); }
  };
  const { confirm } = useDialog();
  /** จองโต๊ะ = นัดจริงของลูกค้าวันนี้ (มีชื่อและเวลา ขึ้นที่คิวนัดด้วย); ช่าง = ใส่เฉพาะเมื่อเลือกเอง */
  const book = async () => {
    setErr(null);
    try {
      const r = await api('/appointments', { method: 'POST', body: { customer_id: customer.customer_id, staff_id: staffId ? Number(staffId) : null, appointment_time: `${today()}T${bookTime}:00`, table_number: table.table_number } });
      toast(r.warning || `จองโต๊ะ ${table.table_number} ให้ ${customer.customer_name} เวลา ${bookTime} แล้ว`, r.warning ? 'warning' : undefined);
      onChanged(); close();
    } catch (e) { setErr(e); }
  };
  const cancelBooking = async (a) => {
    if (!(await confirm({ title: 'ยกเลิกนัด?', message: `${time(a.appointment_time)} ${a.customer_name}`, okText: 'ยกเลิกนัด', cancelText: 'ไม่ยกเลิก', danger: true }))) return;
    setErr(null);
    try { await api(`/appointments/${a.appointment_id}`, { method: 'PATCH', body: { status: 'CANCELLED' } }); toast('ยกเลิกนัดแล้ว'); appts.reload(); onChanged(); } catch (e) { setErr(e); }
  };
  const unreserve = async () => {
    if (!(await confirm({ title: `ยกเลิกการจองโต๊ะ ${table.table_number}?`, message: table.reserved_note ? `การจอง: ${table.reserved_note}` : 'โต๊ะจะกลับเป็นว่าง', okText: 'ยกเลิกการจอง', cancelText: 'ไม่ยกเลิก', danger: true }))) return;
    try { await api(`/tables/${table.table_number}/reserve`, { method: 'PUT', body: { is_reserved: false } }); onChanged(); close(); } catch (e) { setErr(e); }
  };

  const bookBlocked = firstMissing([[customer, 'เลือกลูกค้าก่อน จึงจะจองโต๊ะได้'], [bookTime, 'ใส่เวลาก่อน'], [bookTime > time(new Date()), 'เลือกเวลาหลังจากนี้']]);

  return (
    <>
    <Modal open={Boolean(table)} title={`โต๊ะ ${table?.table_number || ''}`} onClose={close} dirty={Boolean((customer && customer.customer_id !== preset?.customer_id) || pickerDirty)}>
      <div className="space-y-4">
        {booked.map((a) => (
          <section key={a.appointment_id} aria-label={`นัดของ ${a.customer_name}`} className="space-y-2 rounded-xl border-2 border-sky-200 bg-sky-50 p-3">
            <p role="note" className="text-sm text-sky-900">{a.table_number === table?.table_number ? 'โต๊ะนี้มีนัด' : 'นัดที่ยังไม่จัดโต๊ะ'} {time(a.appointment_time)} <b>{a.customer_name}</b> {a.has_allergy && <AllergyTag />} <LateBadge minutes={a.late_minutes} /></p>
            <div className="text-sm text-stone-700">{[a.services?.length ? a.services.join(', ') : a.service_name, a.staff_name && `ช่าง ${a.staff_name}`].filter(Boolean).join(' · ')}</div>
            <button type="button" className="btn-primary btn-lg w-full" disabled={busy} aria-label={`ลูกค้ามาแล้ว เปิดโต๊ะ: ${a.customer_name}`} onClick={() => run(() => open(a))}>ลูกค้ามาแล้ว เปิดโต๊ะ</button>
            {lateLevel(a.late_minutes) && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CallLink phone={a.phone} className="py-2" />
                <button type="button" className="btn-secondary" onClick={() => setLate({ appointment: a, mode: lateLevel(a.late_minutes) === 'overdue' ? 'choose' : 'move' })}>{lateLevel(a.late_minutes) === 'overdue' ? 'ลูกค้าไม่มา?' : 'เลื่อนเวลา'}</button>
              </div>
            )}
            <div className="text-right"><button type="button" className="btn-link-danger" aria-label={`ยกเลิกนัด: ${a.customer_name}`} onClick={() => cancelBooking(a)}>ยกเลิกนัด</button></div>
          </section>
        ))}
        {table?.is_reserved && <p role="note" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">โต๊ะนี้จองไว้: <b>{table.reserved_note || 'ไม่ได้ระบุชื่อ'}</b> — ถ้าเปิดโต๊ะ การจองนี้จะถูกลบ</p>}
        <FieldGroup label={booked.length ? 'หรือเลือกลูกค้าคนอื่น' : 'ลูกค้า'}><CustomerPicker value={customer} onChange={setCustomer} onDirtyChange={setPickerDirty} /></FieldGroup>
        <StylistSelect value={stylist} onChange={setStaffId} staff={staff.data} />
        <ErrorText error={err} />
        <div>
          <button className="btn-primary btn-lg w-full" disabled={busy || !customer || !stylist} onClick={() => run(() => open())}>{busy ? 'กำลังบันทึก…' : 'เปิด Session บริการ'}</button>
          <WhyDisabled reason={firstMissing([[customer, 'ค้นหาแล้วแตะชื่อลูกค้าในรายการก่อน จึงจะเปิด Session ได้'], [stylist, CHOOSE_STYLIST]])} />
        </div>
        <div className="border-t border-stone-100 pt-3">
          {table?.is_reserved ? (
            <button className="btn-secondary w-full" onClick={unreserve}>ยกเลิกการจองโต๊ะ</button>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (!bookBlocked) run(book); }}>
              <div className="flex items-end gap-2">
                <Field label="หรือจองโต๊ะไว้วันนี้ เวลา"><input type="time" className="input" value={bookTime} onChange={(e) => setBookTime(e.target.value)} /></Field>
                <button type="submit" className="btn-secondary shrink-0" disabled={busy || Boolean(bookBlocked)}>จองโต๊ะ</button>
              </div>
              <WhyDisabled reason={bookBlocked} />
            </form>
          )}
        </div>
      </div>
    </Modal>
    <LateDialog late={late} onClose={() => setLate(null)} onChanged={() => { appts.reload(); onChanged(); }} />
    </>
  );
}
