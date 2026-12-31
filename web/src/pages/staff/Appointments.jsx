import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../../lib/auth.jsx';
import { defaultStylist } from '../../lib/stylist.js';
import { useAskStylist } from '../../components/StylistSelect.jsx';
import { NoteField, ServicesField, StaffField, TableField } from '../../components/BookingFields.jsx';
import { api } from '../../lib/api.js';
import { useApi, useBusy, useDraft } from '../../lib/hooks.js';
import { lateLevel } from '../../lib/late.js';
import { CallLink, LateBadge, LateDialog } from '../../components/LateAppointment.jsx';
import { time, today } from '../../lib/format.js';
import MonthCalendar from '../../components/MonthCalendar.jsx';
import { dayForMonth, groupByDay, isSaneDay, monthRange } from '../../lib/calendar.js';
import CustomerPicker from '../../components/CustomerPicker.jsx';
import { firstMissing } from '../../lib/missing.js';
import { formDirty } from '../../lib/draft.js';
import { startTableChoice, tableText } from '../../lib/tables-health.js';
import { AllergyTag, Empty, ErrorText, Field, FieldGroup, Modal, PageHeader, Spinner, useDialog, useToast, WhyDisabled } from '../../components/ui.jsx';

const STATUS = { PENDING: ['รอยืนยัน', 'bg-amber-100 text-amber-800'], CONFIRMED: ['ยืนยันแล้ว', 'bg-sky-100 text-sky-800'], IN_SERVICE: ['กำลังบริการ', 'bg-brand-100 text-brand-700'], DONE: ['เสร็จ', 'bg-emerald-100 text-emerald-700'], CANCELLED: ['ยกเลิก', 'bg-stone-100 text-stone-700'], NO_SHOW: ['ไม่มาตามนัด', 'bg-red-50 text-red-800'] };

export default function Appointments() {
  const [params, setParams] = useSearchParams();
  const startDay = isSaneDay(params.get('date') || '') ? params.get('date') : today(); // ลิงก์จากหน้าแจ้งเตือน
  const { user } = useAuth();
  const askStylist = useAskStylist();
  const [d, setD] = useState(startDay);
  const [ym, setYm] = useState(() => { const [y, m] = startDay.split('-').map(Number); return { year: y, month: m - 1 }; });
  const { from, to } = monthRange(ym.year, ym.month);
  const monthData = useApi(`/appointments?from=${from}&to=${to}`, { intervalMs: 15000 });
  // ช่างบนมือถือตัวเอง: ดูเฉพาะคิวของฉัน + คิวที่ยังไม่ระบุช่าง (จำไว้ในเครื่อง)
  const [mine, setMine] = useState(() => user.role === 'staff' && localStorage.getItem('my-queue-only') === '1');
  const toggleMine = (v) => { setMine(v); localStorage.setItem('my-queue-only', v ? '1' : '0'); };
  const rows = useMemo(() => (mine && monthData.data ? monthData.data.filter((a) => a.staff_id == null || a.staff_id === user.sub) : monthData.data), [monthData.data, mine, user.sub]);
  const data = useMemo(() => (rows ? groupByDay(rows)[d] || [] : null), [rows, d]);
  const reload = monthData.reload;
  const pickDay = (day) => {
    setD(day);
    const [y, m] = day.split('-').map(Number);
    if (y !== ym.year || m - 1 !== ym.month) setYm({ year: y, month: m - 1 });
  };
  const [, runTables] = useBusy();
  const [saving, setSaving] = useState(null); // นัดที่กำลังบันทึกสถานะ: ปุ่มของแถวนั้นกดซ้ำไม่ได้
  const savingRef = useRef(false);
  const [add, setAdd] = useState(false);
  const [edit, setEdit] = useState(null);
  const forId = params.get('customer'); // มาจากปุ่ม "จองคิว" ในหน้าลูกค้า
  const forCustomer = useApi(forId ? `/customers/${forId}` : null).data;
  const [preset, setPreset] = useState(null);
  // ล้าง ?customer ก่อนเปิดกล่อง: แก้ URL ตอนกล่องเปิดอยู่ทำให้ปุ่ม Back ต้องกดสองครั้ง
  useEffect(() => { if (forId && forCustomer) { setPreset(forCustomer); setParams({}, { replace: true }); setAdd(true); } }, [forId, forCustomer]); // eslint-disable-line react-hooks/exhaustive-deps
  const [late, setLate] = useState(null); // { appointment, mode } ของกล่อง "ลูกค้ายังไม่มา"
  const toast = useToast();
  const { ask, confirm } = useDialog();
  const nav = useNavigate();

  const setStatus = async (a, status) => {
    if (savingRef.current) return;
    if (status === 'CANCELLED' && !(await confirm({ title: 'ยกเลิกนัด?', message: `${time(a.appointment_time)} ${a.customer_name}`, okText: 'ยกเลิกนัด', cancelText: 'ไม่ยกเลิก', danger: true }))) return;
    if (savingRef.current) return;
    savingRef.current = true; setSaving(a.appointment_id);
    try {
      await api(`/appointments/${a.appointment_id}`, { method: 'PATCH', body: { status } });
      toast({ CANCELLED: 'ยกเลิกนัดแล้ว', DONE: 'บันทึกว่าลูกค้ามาแล้ว' }[status] || 'ยืนยันนัดแล้ว');
    } catch (e) { toast(e.message, 'error'); }
    // โหลดคิวใหม่ทั้งตอนสำเร็จและไม่สำเร็จ (ไม่สำเร็จมักเพราะจอนี้เก่ากว่าของจริง) แล้วค่อยเปิดปุ่ม
    try { await reload(); } finally { savingRef.current = false; setSaving(null); }
  };
  // ถามสถานะโต๊ะสดทุกครั้งที่กด: หน้านี้เปิดค้างไว้นาน และกดก่อนโหลดเสร็จต้องไม่กลายเป็น "ไม่มีโต๊ะ"
  const loadTables = () => runTables(() => api('/tables').catch((e) => { toast(e.message, 'error'); }));
  const start = async (a) => {
    const tables = await loadTables();
    if (!tables) return;
    const free = tables.filter((t) => t.status !== 'BUSY');
    if (!free.length) { toast('ไม่มีโต๊ะว่างตอนนี้', 'warning'); return; }
    const table = await ask({ title: `เริ่มบริการ: ${a.customer_name}`, label: 'เปิด Session ที่โต๊ะ', ...startTableChoice(a, free), okText: 'เปิด Session' });
    if (!table) return;
    const staffId = Number(a.staff_active === false ? defaultStylist(user) : defaultStylist(user, a.staff_id))
      || await askStylist({ title: `ใครดูแล ${a.customer_name}?`, message: 'ยอดงานและค่าคอมมิชชันเป็นของช่างที่เลือก', okText: 'เริ่มบริการ' });
    if (!staffId) return;
    try {
      const s = await api('/sessions', { method: 'POST', body: { table_number: table, customer_id: a.customer_id, staff_id: staffId, appointment_id: a.appointment_id } });
      if (s.warning) toast(s.warning, 'warning');
      nav(`/sessions/${s.session_id}`);
    } catch (e) { toast(e.message, 'error'); }
  };
  /** จัด/ย้าย/ล้างโต๊ะของนัด: โต๊ะต้องว่าง (ไม่ว่าง = ข้อความจากระบบ), หมวดไม่ตรง = บันทึกได้แต่เตือน */
  const NO_TABLE = '__none';
  const setTable = async (a) => {
    const tables = await loadTables();
    if (!tables) return;
    const options = [{ value: NO_TABLE, label: 'ยังไม่จัดโต๊ะ' }, ...tables.map((t) => ({ value: t.table_number, label: t.display_name ? `${t.table_number} — ${t.display_name}` : t.table_number }))];
    const v = await ask({ title: `โต๊ะของนัด ${time(a.appointment_time)} ${a.customer_name}`, label: 'โต๊ะ', defaultValue: a.table_number || NO_TABLE, okText: 'บันทึก', options });
    if (!v) return;
    try {
      const r = await api(`/appointments/${a.appointment_id}`, { method: 'PATCH', body: { table_number: v === NO_TABLE ? null : v } });
      toast(r.warning || 'บันทึกโต๊ะแล้ว', r.warning ? 'warning' : undefined);
      reload();
    } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <PageHeader title="คิวนัดหมาย" actions={<><input type="date" aria-label="เลือกวันที่" className="input w-auto" value={d} onChange={(e) => isSaneDay(e.target.value) && pickDay(e.target.value)} /><button className="btn-primary" onClick={() => setAdd(true)}>+ เพิ่มนัด</button></>} />
      <MonthCalendar year={ym.year} month={ym.month} appointments={rows} selected={d} onSelect={pickDay} onMonthChange={(year, month) => { setYm({ year, month }); setD(dayForMonth(year, month, today())); }} />
      <h2 className="mb-2 font-semibold">นัดวันที่ {new Date(`${d}T00:00:00`).toLocaleDateString('th-TH', { dateStyle: 'long' })}</h2>
      {user.role === 'staff' && <label className="mb-2 flex w-fit items-center gap-2 text-sm"><input type="checkbox" checked={mine} onChange={(e) => toggleMine(e.target.checked)} /> เฉพาะคิวของฉัน (รวมคิวที่ยังไม่ระบุช่าง)</label>}
      <div className="card overflow-x-auto p-0">
        {!data && <Spinner error={monthData.error} onRetry={reload} />}
        {data?.length === 0 && <Empty>{mine ? 'ไม่มีคิวของคุณในวันนี้' : 'ไม่มีนัดในวันนี้'}</Empty>}
        {data?.length > 0 && (
          <table className="table table-actions table-cards" role="table">
            <thead><tr><th scope="col">เวลา</th><th scope="col">ลูกค้า</th><th scope="col">บริการ</th><th scope="col">ช่าง</th><th scope="col">โต๊ะ</th><th scope="col">สถานะ</th><th scope="col"><span className="sr-only">จัดการ</span></th></tr></thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.appointment_id} role="row" aria-busy={saving === a.appointment_id}>
                  <td role="cell" className="font-semibold">{time(a.appointment_time)}</td>
                  <td role="cell">{a.customer_name} {a.has_allergy && <AllergyTag />}<div className="text-xs text-stone-600">{lateLevel(a.late_minutes) ? <CallLink phone={a.phone} /> : a.phone}</div>{a.no_show_count > 0 && <div className="text-xs text-orange-800">เคยไม่มาตามนัด {a.no_show_count} ครั้ง</div>}</td>
                  <td role="cell" data-label="บริการ">
                    {a.services?.length ? a.services.join(', ') : (a.service_name || '-')}
                    {a.note && <div className="text-xs text-stone-600">📝 {a.note}</div>}
                  </td>
                  <td role="cell" data-label="ช่าง">{a.staff_name || '-'}{a.staff_active === false && ['PENDING', 'CONFIRMED'].includes(a.status) && <div><span className="badge bg-red-100 text-red-700">ช่างไม่อยู่แล้ว — เปลี่ยนช่าง</span></div>}</td>
                  <td role="cell" data-label="">{(a.table_active !== false && tableText(a)) || <span className="badge bg-stone-100 text-stone-700">ยังไม่จัดโต๊ะ</span>}</td>
                  <td role="cell" data-label="สถานะ"><span className={`badge ${STATUS[a.status][1]}`}>{saving === a.appointment_id ? 'กำลังบันทึก…' : STATUS[a.status][0]}</span> <LateBadge minutes={a.late_minutes} />{a.status === 'CANCELLED' && a.cancelled_by && <div className="text-xs text-stone-600">โดย {a.cancelled_by}</div>}</td>
                  <td role="cell" className="space-x-2 whitespace-nowrap text-right"><fieldset className="contents" disabled={saving === a.appointment_id}>
                    {a.status === 'PENDING' && <button className="btn-row text-sky-700" onClick={() => setStatus(a, 'CONFIRMED')}>ยืนยัน</button>}
                    {lateLevel(a.late_minutes) === 'overdue' && <button className="btn-row font-semibold text-red-700" onClick={() => setLate({ appointment: a, mode: 'choose' })}>ลูกค้าไม่มา?</button>}
                    {lateLevel(a.late_minutes) === 'late' && <button className="btn-row text-stone-700" onClick={() => setLate({ appointment: a, mode: 'move' })}>เลื่อนเวลา</button>}
                    {a.status === 'NO_SHOW' && a.slot_over && <button className="btn-row text-stone-700" onClick={() => setStatus(a, 'DONE')}>ลูกค้ามาจริง</button>}
                    {a.status === 'NO_SHOW' && !a.slot_over && d === today() && <button className="btn-row text-stone-700" onClick={() => setStatus(a, 'CONFIRMED')}>กดผิด แก้กลับ</button>}
                    {['PENDING', 'CONFIRMED', 'NO_SHOW'].includes(a.status) && d === today() && <button className="btn-row font-semibold text-brand-700" onClick={() => start(a)}>เริ่มบริการ</button>}
                    {['PENDING', 'CONFIRMED'].includes(a.status) && <button className="btn-row text-stone-700" onClick={() => setTable(a)}>โต๊ะ</button>}
                    {['PENDING', 'CONFIRMED'].includes(a.status) && <button className="btn-row text-stone-700" onClick={() => setEdit(a)}>แก้นัด</button>}
                    {['PENDING', 'CONFIRMED'].includes(a.status) && <button className="btn-link-danger" onClick={() => setStatus(a, 'CANCELLED')}>ยกเลิก</button>}
                  </fieldset></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <LateDialog late={late} onClose={() => setLate(null)} onChanged={reload} />
      <AddAppointment open={add} date={d} preset={preset} onClose={() => { setAdd(false); setPreset(null); }} onSaved={reload} />
      <EditAppointment appointment={edit} onClose={() => setEdit(null)} onSaved={(day) => { reload(); if (day !== d) pickDay(day); }} />
    </>
  );
}

/** แก้นัดที่ยังรออยู่: วันเวลา บริการ ช่าง โต๊ะ โน้ต — ส่งเฉพาะช่องที่เปลี่ยน (แก้แค่โน้ตต้องไม่กลายเป็นเลื่อนนัด) */
function EditAppointment({ appointment: a, onClose, onSaved }) {
  const services = useApi(a ? '/services?all=1' : null);
  const staff = useApi(a ? '/staff?active=1' : null);
  const tables = useApi(a ? '/tables' : null);
  const shop = useApi(a ? '/shop-info' : null);
  const [f, setF, dirty] = useDraft();
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const toast = useToast();
  const from = a && { date: new Date(a.appointment_time).toLocaleDateString('sv-SE'), time: time(a.appointment_time), service_ids: a.service_ids, staff_id: a.staff_id ? String(a.staff_id) : '', table_number: a.table_number || '', note: a.note || '' };
  useEffect(() => { setF(from); setErr(null); }, [a]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    setErr(null);
    const body = {};
    if (f.date !== from.date || f.time !== from.time) body.appointment_time = `${f.date}T${f.time}:00`;
    if (JSON.stringify(f.service_ids) !== JSON.stringify(from.service_ids)) body.service_ids = f.service_ids;
    if (f.staff_id !== from.staff_id) body.staff_id = f.staff_id ? Number(f.staff_id) : null;
    if (f.table_number !== from.table_number) body.table_number = f.table_number || null;
    if (f.note !== from.note) body.note = f.note;
    try {
      const r = await api(`/appointments/${a.appointment_id}`, { method: 'PATCH', body });
      toast(r.warning ? `แก้นัดแล้ว — ${r.warning}` : 'แก้นัดแล้ว', r.warning ? 'warning' : undefined);
      onSaved(f.date); onClose();
    } catch (e) { setErr(e); }
  };
  return (
    <Modal open={Boolean(a && f)} title={`แก้นัด ${a?.customer_name || ''}`} onClose={onClose} dirty={dirty}>
      {a && f && (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="วันที่"><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="เวลา"><input type="time" className="input" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
          </div>
          {shop.data && <p className="text-xs text-stone-600">ร้านรับนัด {shop.data.hours_text}</p>}
          <ServicesField services={services.data} value={f.service_ids} keep={a.service_ids} onChange={(service_ids) => setF({ ...f, service_ids })} />
          <StaffField staff={staff.data} gone={a.staff_active === false ? a : null} value={f.staff_id} onChange={(staff_id) => setF({ ...f, staff_id })} />
          <TableField tables={tables.data} value={f.table_number} onChange={(table_number) => setF({ ...f, table_number })} />
          <NoteField value={f.note} onChange={(note) => setF({ ...f, note })} />
          <p className="text-xs text-stone-600">ลูกค้าที่มีบัญชีเว็บจะเห็นการเปลี่ยนแปลงในหน้าบัญชี ถ้าเปลี่ยนเวลา ควรโทรคุยกับลูกค้าก่อน: {a.phone}</p>
          <ErrorText error={err} />
          <div>
            <button type="submit" className="btn-primary w-full" disabled={busy || !dirty || !f.date || !f.time}>{busy ? 'กำลังบันทึก…' : 'บันทึกการแก้ไข'}</button>
            <WhyDisabled reason={dirty ? null : 'ยังไม่มีการเปลี่ยนแปลง'} />
          </div>
        </form>
      )}
    </Modal>
  );
}

const EMPTY_APPOINTMENT = { service_ids: [], staff_id: '', time: '10:00', table_number: '', note: '' };

function AddAppointment({ open, date: d, preset, onClose, onSaved }) {
  const services = useApi(open ? '/services' : null);
  const shop = useApi(open ? '/shop-info' : null);
  const toast = useToast();
  const staff = useApi(open ? '/staff?active=1' : null);
  const tables = useApi(open ? '/tables' : null);
  const [c, setC] = useState(null);
  const [f, setF] = useState(EMPTY_APPOINTMENT);
  const [pickerDirty, setPickerDirty] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  useEffect(() => { if (open && preset) setC(preset); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = Boolean(c && c.customer_id !== preset?.customer_id) || pickerDirty || formDirty(EMPTY_APPOINTMENT, f);
  // ปิดกล่อง (บันทึกแล้ว หรือยืนยันทิ้ง) = ล้างฟอร์ม ไม่ให้ค่าค้างไปถึงตอนเปิดครั้งหน้า
  const close = () => { setC(null); setF(EMPTY_APPOINTMENT); setErr(null); onClose(); };
  const save = async () => {
    try {
      const r = await api('/appointments', { method: 'POST', body: { customer_id: c.customer_id, service_ids: f.service_ids, note: f.note || null, staff_id: f.staff_id ? Number(f.staff_id) : null, appointment_time: `${d}T${f.time}:00`, table_number: f.table_number || null } });
      onSaved(); close(); toast(r.warning ? `บันทึกนัดแล้ว — ${r.warning}` : 'บันทึกนัดแล้ว', r.warning ? 'warning' : undefined);
    } catch (e) { setErr(e); }
  };
  return (
    <Modal open={open} title={`เพิ่มนัด ${d}`} onClose={close} dirty={dirty}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
        <FieldGroup label="ลูกค้า"><CustomerPicker value={c} onChange={setC} onDirtyChange={setPickerDirty} /></FieldGroup>
        <Field label="เวลา" hint={shop.data && `ร้านรับนัด ${shop.data.hours_text}`}><input type="time" className="input" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        <ServicesField services={services.data} value={f.service_ids} onChange={(service_ids) => setF({ ...f, service_ids })} />
        <StaffField staff={staff.data} value={f.staff_id} onChange={(staff_id) => setF({ ...f, staff_id })} />
        <TableField tables={tables.data} value={f.table_number} onChange={(table_number) => setF({ ...f, table_number })} />
        <NoteField value={f.note} onChange={(note) => setF({ ...f, note })} />
        <ErrorText error={err} />
        <div>
          <button type="submit" className="btn-primary w-full" disabled={busy || !c}>{busy ? 'กำลังบันทึก…' : 'บันทึกนัด'}</button>
          <WhyDisabled reason={firstMissing([[c, 'ค้นหาแล้วแตะชื่อลูกค้าในรายการก่อน']])} />
        </div>
      </form>
    </Modal>
  );
}
