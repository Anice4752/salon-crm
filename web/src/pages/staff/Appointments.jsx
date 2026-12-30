import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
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
  const [d, setD] = useState(today());
  const [ym, setYm] = useState(() => { const [y, m] = today().split('-').map(Number); return { year: y, month: m - 1 }; });
  const { from, to } = monthRange(ym.year, ym.month);
  const monthData = useApi(`/appointments?from=${from}&to=${to}`, { intervalMs: 15000 });
  const data = useMemo(() => (monthData.data ? groupByDay(monthData.data)[d] || [] : null), [monthData.data, d]);
  const reload = monthData.reload;
  const pickDay = (day) => {
    setD(day);
    const [y, m] = day.split('-').map(Number);
    if (y !== ym.year || m - 1 !== ym.month) setYm({ year: y, month: m - 1 });
  };
  const [, runTables] = useBusy();
  const [add, setAdd] = useState(false);
  const [late, setLate] = useState(null); // { appointment, mode } ของกล่อง "ลูกค้ายังไม่มา"
  const toast = useToast();
  const { ask, confirm } = useDialog();
  const nav = useNavigate();

  const setStatus = async (a, status) => {
    if (status === 'CANCELLED' && !(await confirm({ title: 'ยกเลิกนัด?', message: `${time(a.appointment_time)} ${a.customer_name}`, okText: 'ยกเลิกนัด', cancelText: 'ไม่ยกเลิก', danger: true }))) return;
    try {
      await api(`/appointments/${a.appointment_id}`, { method: 'PATCH', body: { status } });
      toast({ CANCELLED: 'ยกเลิกนัดแล้ว', DONE: 'บันทึกว่าลูกค้ามาแล้ว' }[status] || 'ยืนยันนัดแล้ว');
      reload();
    } catch (e) { toast(e.message, 'error'); }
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
    try {
      const s = await api('/sessions', { method: 'POST', body: { table_number: table, customer_id: a.customer_id, staff_id: a.staff_id || undefined, appointment_id: a.appointment_id } });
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
      <MonthCalendar year={ym.year} month={ym.month} appointments={monthData.data} selected={d} onSelect={pickDay} onMonthChange={(year, month) => { setYm({ year, month }); setD(dayForMonth(year, month, today())); }} />
      <h2 className="mb-2 font-semibold">นัดวันที่ {new Date(`${d}T00:00:00`).toLocaleDateString('th-TH', { dateStyle: 'long' })}</h2>
      <div className="card overflow-x-auto p-0">
        {!data && <Spinner error={monthData.error} onRetry={reload} />}
        {data?.length === 0 && <Empty>ไม่มีนัดในวันนี้</Empty>}
        {data?.length > 0 && (
          <table className="table table-actions">
            <thead><tr><th scope="col">เวลา</th><th scope="col">ลูกค้า</th><th scope="col">บริการ</th><th scope="col">ช่าง</th><th scope="col">โต๊ะ</th><th scope="col">สถานะ</th><th scope="col"><span className="sr-only">จัดการ</span></th></tr></thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.appointment_id}>
                  <td className="font-semibold">{time(a.appointment_time)}</td>
                  <td>{a.customer_name} {a.has_allergy && <AllergyTag />}<div className="text-xs text-stone-600">{lateLevel(a.late_minutes) ? <CallLink phone={a.phone} /> : a.phone}</div>{a.no_show_count > 0 && <div className="text-xs text-orange-800">เคยไม่มาตามนัด {a.no_show_count} ครั้ง</div>}</td>
                  <td>
                    {a.services?.length ? a.services.join(', ') : (a.service_name || '-')}
                    {a.note && <div className="text-xs text-stone-600">📝 {a.note}</div>}
                  </td>
                  <td>{a.staff_name || '-'}</td>
                  <td>{(a.table_active !== false && tableText(a)) || <span className="badge bg-stone-100 text-stone-700">ยังไม่จัดโต๊ะ</span>}</td>
                  <td><span className={`badge ${STATUS[a.status][1]}`}>{STATUS[a.status][0]}</span> <LateBadge minutes={a.late_minutes} /></td>
                  <td className="space-x-2 whitespace-nowrap text-right">
                    {a.status === 'PENDING' && <button className="text-sm text-sky-700" onClick={() => setStatus(a, 'CONFIRMED')}>ยืนยัน</button>}
                    {lateLevel(a.late_minutes) === 'overdue' && <button className="text-sm font-semibold text-red-700" onClick={() => setLate({ appointment: a, mode: 'choose' })}>ลูกค้าไม่มา?</button>}
                    {lateLevel(a.late_minutes) === 'late' && <button className="text-sm text-stone-700" onClick={() => setLate({ appointment: a, mode: 'move' })}>เลื่อนเวลา</button>}
                    {a.status === 'NO_SHOW' && a.slot_over && <button className="text-sm text-stone-700" onClick={() => setStatus(a, 'DONE')}>ลูกค้ามาจริง</button>}
                    {a.status === 'NO_SHOW' && !a.slot_over && d === today() && <button className="text-sm text-stone-700" onClick={() => setStatus(a, 'CONFIRMED')}>กดผิด แก้กลับ</button>}
                    {['PENDING', 'CONFIRMED', 'NO_SHOW'].includes(a.status) && d === today() && <button className="text-sm font-semibold text-brand-700" onClick={() => start(a)}>เริ่มบริการ</button>}
                    {['PENDING', 'CONFIRMED'].includes(a.status) && <button className="text-sm text-stone-700" onClick={() => setTable(a)}>โต๊ะ</button>}
                    {['PENDING', 'CONFIRMED'].includes(a.status) && <button className="btn-link-danger" onClick={() => setStatus(a, 'CANCELLED')}>ยกเลิก</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <LateDialog late={late} onClose={() => setLate(null)} onChanged={reload} />
      <AddAppointment open={add} date={d} onClose={() => setAdd(false)} onSaved={reload} />
    </>
  );
}

const EMPTY_APPOINTMENT = { service_id: '', staff_id: '', time: '10:00', table_number: '' };

function AddAppointment({ open, date: d, onClose, onSaved }) {
  const services = useApi(open ? '/services' : null);
  const shop = useApi(open ? '/shop-info' : null);
  const toast = useToast();
  const staff = useApi(open ? '/staff' : null);
  const tables = useApi(open ? '/tables' : null);
  const [c, setC] = useState(null);
  const [f, setF] = useState(EMPTY_APPOINTMENT);
  const [pickerDirty, setPickerDirty] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const dirty = Boolean(c) || pickerDirty || formDirty(EMPTY_APPOINTMENT, f);
  // ปิดกล่อง (บันทึกแล้ว หรือยืนยันทิ้ง) = ล้างฟอร์ม ไม่ให้ค่าค้างไปถึงตอนเปิดครั้งหน้า
  const close = () => { setC(null); setF(EMPTY_APPOINTMENT); setErr(null); onClose(); };
  const save = async () => {
    try {
      const r = await api('/appointments', { method: 'POST', body: { customer_id: c.customer_id, service_id: f.service_id ? Number(f.service_id) : null, staff_id: f.staff_id ? Number(f.staff_id) : null, appointment_time: `${d}T${f.time}:00`, table_number: f.table_number || null } });
      onSaved(); close(); toast(r.warning ? `บันทึกนัดแล้ว — ${r.warning}` : 'บันทึกนัดแล้ว', r.warning ? 'warning' : undefined);
    } catch (e) { setErr(e); }
  };
  return (
    <Modal open={open} title={`เพิ่มนัด ${d}`} onClose={close} dirty={dirty}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
        <FieldGroup label="ลูกค้า"><CustomerPicker value={c} onChange={setC} onDirtyChange={setPickerDirty} /></FieldGroup>
        <Field label="เวลา" hint={shop.data && `ร้านรับนัด ${shop.data.hours_text}`}><input type="time" className="input" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        <Field label="บริการ"><select className="input" value={f.service_id} onChange={(e) => setF({ ...f, service_id: e.target.value })}><option value="">-</option>{services.data?.map((s) => <option key={s.service_id} value={s.service_id}>{s.service_name}</option>)}</select></Field>
        <Field label="ช่าง"><select className="input" value={f.staff_id} onChange={(e) => setF({ ...f, staff_id: e.target.value })}><option value="">ไม่ระบุ</option>{staff.data?.map((s) => <option key={s.staff_id} value={s.staff_id}>{s.staff_name}</option>)}</select></Field>
        <Field label="โต๊ะ" hint="ไม่บังคับ — โต๊ะต้องว่างช่วงเวลานี้"><select className="input" value={f.table_number} onChange={(e) => setF({ ...f, table_number: e.target.value })}><option value="">ยังไม่จัดโต๊ะ</option>{tables.data?.map((t) => <option key={t.table_number} value={t.table_number}>{t.display_name ? `${t.table_number} — ${t.display_name}` : t.table_number}</option>)}</select></Field>
        <ErrorText error={err} />
        <div>
          <button type="submit" className="btn-primary w-full" disabled={busy || !c}>{busy ? 'กำลังบันทึก…' : 'บันทึกนัด'}</button>
          <WhyDisabled reason={firstMissing([[c, 'ค้นหาแล้วแตะชื่อลูกค้าในรายการก่อน']])} />
        </div>
      </form>
    </Modal>
  );
}
