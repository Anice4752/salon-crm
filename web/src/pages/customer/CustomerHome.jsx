import { useState } from 'react';
import { firstMissing } from '../../lib/missing.js';
import { useNavigate } from 'react-router';
import { api, assetUrl } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { baht, date, dateTime, today } from '../../lib/format.js';
import { Empty, ErrorText, Field, Modal, PhotoThumb, Spinner, useDialog, useToast, WhyDisabled } from '../../components/ui.jsx';

const ST = { PENDING: 'รอร้านยืนยัน', CONFIRMED: 'ยืนยันแล้ว', IN_SERVICE: 'กำลังบริการ', DONE: 'เสร็จแล้ว', CANCELLED: 'ยกเลิก' };

export default function CustomerHome() {
  const { data: me, error, reload } = useApi('/me');
  const appts = useApi('/me/appointments');
  const { logout } = useAuth();
  const nav = useNavigate();
  const [tab, setTab] = useState('voucher');
  const [book, setBook] = useState(false);
  const [edit, setEdit] = useState(false);
  const toast = useToast();
  const { confirm } = useDialog();
  if (!me) return <div className="p-4"><Spinner error={error} onRetry={reload} /></div>;

  const cancel = async (a) => {
    if (!(await confirm({ title: 'ยกเลิกนัดนี้?', message: `${dateTime(a.appointment_time)} ${a.service_name || ''}`, okText: 'ยกเลิกนัด', cancelText: 'ไม่ยกเลิก', danger: true }))) return;
    try { await api(`/me/appointments/${a.appointment_id}/cancel`, { method: 'POST' }); appts.reload(); toast('ยกเลิกนัดแล้ว'); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="mx-auto min-h-screen max-w-md bg-white">
      <header className="bg-brand-600 p-5 text-white">
        <div className="flex justify-between"><div className="text-sm opacity-80">สวัสดี</div><button className="min-h-8 rounded px-2 text-sm underline" onClick={async () => { await logout(); nav('/c/login'); }}>ออกจากระบบ</button></div>
        <h1 className="text-xl font-bold">{me.customer_name}</h1>
        <div className="text-sm opacity-80">{me.phone}</div>
      </header>
      <div className="flex border-b" role="tablist" aria-label="ข้อมูลสมาชิก">{[['voucher', 'Voucher'], ['history', 'ประวัติทำผม'], ['appt', 'จองคิว'], ['profile', 'ข้อมูลของฉัน']].map(([k, l]) => (
        <button key={k} role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls="tab-panel" className={`flex-1 py-3 text-sm ${tab === k ? 'border-b-2 border-brand-600 font-semibold text-brand-700' : 'text-stone-600'}`} onClick={() => setTab(k)}>{l}</button>
      ))}</div>
      <div className="space-y-3 p-4" role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
        {tab === 'voucher' && (me.vouchers.length === 0 ? <Empty>ยังไม่มี Voucher/Package</Empty> : me.vouchers.map((v) => (
          <div key={v.customer_voucher_id} className={`rounded-2xl p-4 ${v.usable ? 'bg-gradient-to-br from-brand-600 to-brand-700 text-white' : 'bg-stone-100 text-stone-600'}`}>
            <div className="text-sm text-white/90">{v.voucher_name}</div>
            <div className="text-2xl font-bold">{v.option_selected === 'C' ? `${v.remaining_treatments} ครั้ง` : baht(v.remaining_credit)}</div>
            <div className="text-xs text-white/90">ใช้ได้ถึง {date(v.expired_at)}</div>
          </div>
        )))}
        {tab === 'history' && (me.history.length === 0 ? <Empty>ยังไม่มีประวัติ</Empty> : me.history.map((h) => (
          <div key={h.history_id} className="card text-sm">
            <div className="flex justify-between"><b>{h.preset_name || 'บริการ'}</b><span className="text-xs text-stone-600">{dateTime(h.created_at)}</span></div>
            <div className="text-stone-500">ช่าง {h.staff_name}</div>
            {h.hair_condition && <div className="mt-1">สภาพผม / โน้ต: {h.hair_condition}</div>}
            <div className="mt-2 flex gap-2">{h.before_photo_url && <PhotoThumb src={assetUrl(h.before_photo_url)} label="รูปก่อนทำ" className="h-24" />}{h.after_photo_url && <PhotoThumb src={assetUrl(h.after_photo_url)} label="รูปหลังทำ" className="h-24" />}</div>
          </div>
        )))}
        {tab === 'appt' && (
          <>
            <button className="btn-primary w-full" onClick={() => setBook(true)}>+ จองคิวใหม่</button>
            {!appts.data && <Spinner error={appts.error} onRetry={appts.reload} />}
            {appts.data?.length === 0 && <Empty>ยังไม่มีคิวที่จองไว้ — กด “จองคิวใหม่” เพื่อเลือกวันและเวลา</Empty>}
            {appts.data?.map((a) => (
              <div key={a.appointment_id} className="card flex items-center justify-between text-sm">
                <div><b>{dateTime(a.appointment_time)}</b><div>{a.service_name} {a.staff_name && `· ${a.staff_name}`}</div><div className="text-xs text-stone-500">{ST[a.status]}</div></div>
                {['PENDING', 'CONFIRMED'].includes(a.status) && <button className="text-red-600" onClick={() => cancel(a)}>ยกเลิก</button>}
              </div>
            ))}
          </>
        )}
        {tab === 'profile' && (
          <div className="card space-y-2 text-sm">
            <div><b>วันเกิด:</b> {date(me.dob)}</div>
            <div><b>ที่อยู่:</b> {me.address || '-'}</div>
            <div className={me.has_allergy ? 'text-red-700' : ''}><b>ประวัติแพ้สารเคมี:</b> {me.allergies || 'ไม่มี'}</div>
            <button className="btn-secondary" onClick={() => setEdit(true)}>แก้ไขข้อมูล</button>
          </div>
        )}
      </div>
      <BookModal open={book} onClose={() => setBook(false)} onSaved={() => { appts.reload(); toast('จองคิวแล้ว รอร้านยืนยัน'); }} />
      <EditMe open={edit} me={me} onClose={() => setEdit(false)} onSaved={reload} />
    </div>
  );
}

function BookModal({ open, onClose, onSaved }) {
  const services = useApi(open ? '/services' : null);
  const shop = useApi(open ? '/shop-info' : null);
  const [f, setF] = useState({ service_id: '', date: today(), time: '10:00' });
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const save = async () => {
    setErr(null);
    try { await api('/me/appointments', { method: 'POST', body: { service_id: Number(f.service_id), appointment_time: `${f.date}T${f.time}:00` } }); onSaved(); onClose(); setErr(null); } catch (e) { setErr(e); }
  };
  return (
    <Modal open={open} title="จองคิว" onClose={onClose}>
      <div className="space-y-3">
        <Field label="บริการ"><select className="input" value={f.service_id} onChange={(e) => setF({ ...f, service_id: e.target.value })}><option value="">— เลือก —</option>{services.data?.map((s) => <option key={s.service_id} value={s.service_id}>{s.service_name} ({baht(s.price)})</option>)}</select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="วันที่"><input className="input" type="date" min={today()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="เวลา" hint={shop.data && `ร้านเปิด ${shop.data.shop_open}–${shop.data.shop_close} น.`}><input className="input" type="time" min={shop.data?.shop_open} max={shop.data?.shop_close} value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        </div>
        <ErrorText error={err} />
        <div>
          <button className="btn-primary w-full" disabled={busy || !f.service_id} onClick={() => run(save)}>{busy ? 'กำลังบันทึก…' : 'ยืนยันการจอง'}</button>
          <WhyDisabled reason={firstMissing([[f.service_id, 'เลือกบริการก่อน']])} />
        </div>
      </div>
    </Modal>
  );
}

function EditMe({ open, me, onClose, onSaved }) {
  const [f, setF] = useState(null);
  const v = f || { customer_name: me.customer_name, dob: me.dob || '', address: me.address || '', allergies: me.allergies || '' };
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const save = async () => { try { await api('/me', { method: 'PUT', body: { ...v, dob: v.dob || null } }); onSaved(); onClose(); setF(null); } catch (e) { setErr(e); } };
  return (
    <Modal open={open} title="แก้ไขข้อมูลของฉัน" onClose={onClose}>
      <div className="space-y-3">
        <Field label="ชื่อ"><input className="input" value={v.customer_name} onChange={(e) => setF({ ...v, customer_name: e.target.value })} /></Field>
        <Field label="วันเกิด"><input className="input" type="date" value={v.dob} onChange={(e) => setF({ ...v, dob: e.target.value })} /></Field>
        <Field label="ที่อยู่"><textarea className="input" value={v.address} onChange={(e) => setF({ ...v, address: e.target.value })} /></Field>
        <Field label="ประวัติแพ้สารเคมี" hint="ถ้าไม่แพ้ ไม่ต้องกรอก"><textarea className="input" value={v.allergies} onChange={(e) => setF({ ...v, allergies: e.target.value })} /></Field>
        <ErrorText error={err} />
        <button className="btn-primary w-full" onClick={() => run(save)} disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
      </div>
    </Modal>
  );
}
