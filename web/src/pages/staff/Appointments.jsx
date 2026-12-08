import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { time, today } from '../../lib/format.js';
import MonthCalendar from '../../components/MonthCalendar.jsx';
import { dayForMonth, groupByDay, isSaneDay, monthRange } from '../../lib/calendar.js';
import CustomerPicker from '../../components/CustomerPicker.jsx';
import { firstMissing } from '../../lib/missing.js';
import { AllergyTag, Empty, ErrorText, Field, FieldGroup, Modal, PageHeader, Spinner, useDialog, useToast, WhyDisabled } from '../../components/ui.jsx';

const STATUS = { PENDING: ['รอยืนยัน', 'bg-amber-100 text-amber-800'], CONFIRMED: ['ยืนยันแล้ว', 'bg-sky-100 text-sky-800'], IN_SERVICE: ['กำลังบริการ', 'bg-brand-100 text-brand-700'], DONE: ['เสร็จ', 'bg-emerald-100 text-emerald-700'], CANCELLED: ['ยกเลิก', 'bg-stone-100 text-stone-700'] };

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
  const tables = useApi('/tables');
  const [add, setAdd] = useState(false);
  const toast = useToast();
  const { ask, confirm } = useDialog();
  const nav = useNavigate();

  const setStatus = async (a, status) => {
    if (status === 'CANCELLED' && !(await confirm({ title: 'ยกเลิกนัด?', message: `${time(a.appointment_time)} ${a.customer_name}`, okText: 'ยกเลิกนัด', cancelText: 'ไม่ยกเลิก', danger: true }))) return;
    try {
      await api(`/appointments/${a.appointment_id}`, { method: 'PATCH', body: { status } });
      toast(status === 'CANCELLED' ? 'ยกเลิกนัดแล้ว' : 'ยืนยันนัดแล้ว');
      reload();
    } catch (e) { toast(e.message, 'error'); }
  };
  const start = async (a) => {
    const free = (tables.data || []).filter((t) => t.status !== 'BUSY');
    if (!free.length) { toast('ไม่มีโต๊ะว่างตอนนี้', 'warning'); return; }
    const table = await ask({ title: `เริ่มบริการ: ${a.customer_name}`, label: 'เปิด Session ที่โต๊ะ', defaultValue: free[0].table_number, okText: 'เปิด Session',
      options: free.map((t) => ({ value: t.table_number, label: `โต๊ะ ${t.table_number}` })) });
    if (!table) return;
    try {
      const s = await api('/sessions', { method: 'POST', body: { table_number: table, customer_id: a.customer_id, staff_id: a.staff_id || undefined, appointment_id: a.appointment_id } });
      nav(`/sessions/${s.session_id}`);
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
            <thead><tr><th scope="col">เวลา</th><th scope="col">ลูกค้า</th><th scope="col">บริการ</th><th scope="col">ช่าง</th><th scope="col">สถานะ</th><th scope="col"><span className="sr-only">จัดการ</span></th></tr></thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.appointment_id}>
                  <td className="font-semibold">{time(a.appointment_time)}</td>
                  <td>{a.customer_name} {a.has_allergy && <AllergyTag />}<div className="text-xs text-stone-600">{a.phone}</div></td>
                  <td>
                    {a.services?.length ? a.services.join(', ') : (a.service_name || '-')}
                    {a.note && <div className="text-xs text-stone-600">📝 {a.note}</div>}
                  </td>
                  <td>{a.staff_name || '-'}</td>
                  <td><span className={`badge ${STATUS[a.status][1]}`}>{STATUS[a.status][0]}</span></td>
                  <td className="space-x-2 whitespace-nowrap text-right">
                    {a.status === 'PENDING' && <button className="text-sm text-sky-700" onClick={() => setStatus(a, 'CONFIRMED')}>ยืนยัน</button>}
                    {['PENDING', 'CONFIRMED'].includes(a.status) && d === today() && <button className="text-sm font-semibold text-brand-700" onClick={() => start(a)}>เริ่มบริการ</button>}
                    {['PENDING', 'CONFIRMED'].includes(a.status) && <button className="btn-link-danger" onClick={() => setStatus(a, 'CANCELLED')}>ยกเลิก</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <AddAppointment open={add} date={d} onClose={() => setAdd(false)} onSaved={reload} />
    </>
  );
}

function AddAppointment({ open, date: d, onClose, onSaved }) {
  const services = useApi(open ? '/services' : null);
  const shop = useApi(open ? '/shop-info' : null);
  const toast = useToast();
  const staff = useApi(open ? '/staff' : null);
  const [c, setC] = useState(null);
  const [f, setF] = useState({ service_id: '', staff_id: '', time: '10:00' });
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const save = async () => {
    try {
      await api('/appointments', { method: 'POST', body: { customer_id: c.customer_id, service_id: f.service_id ? Number(f.service_id) : null, staff_id: f.staff_id ? Number(f.staff_id) : null, appointment_time: `${d}T${f.time}:00` } });
      onSaved(); onClose(); setC(null); setErr(null); toast('บันทึกนัดแล้ว');
    } catch (e) { setErr(e); }
  };
  return (
    <Modal open={open} title={`เพิ่มนัด ${d}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
        <FieldGroup label="ลูกค้า"><CustomerPicker value={c} onChange={setC} /></FieldGroup>
        <Field label="เวลา" hint={shop.data && `ร้านรับนัด ${shop.data.shop_open}–${shop.data.shop_close} น.`}><input type="time" className="input" min={shop.data?.shop_open} max={shop.data?.shop_close} value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        <Field label="บริการ"><select className="input" value={f.service_id} onChange={(e) => setF({ ...f, service_id: e.target.value })}><option value="">-</option>{services.data?.map((s) => <option key={s.service_id} value={s.service_id}>{s.service_name}</option>)}</select></Field>
        <Field label="ช่าง"><select className="input" value={f.staff_id} onChange={(e) => setF({ ...f, staff_id: e.target.value })}><option value="">ไม่ระบุ</option>{staff.data?.map((s) => <option key={s.staff_id} value={s.staff_id}>{s.staff_name}</option>)}</select></Field>
        <ErrorText error={err} />
        <div>
          <button type="submit" className="btn-primary w-full" disabled={busy || !c}>{busy ? 'กำลังบันทึก…' : 'บันทึกนัด'}</button>
          <WhyDisabled reason={firstMissing([[c, 'ค้นหาแล้วแตะชื่อลูกค้าในรายการก่อน']])} />
        </div>
      </form>
    </Modal>
  );
}
