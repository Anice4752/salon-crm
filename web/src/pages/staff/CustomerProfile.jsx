import { useEffect, useState } from 'react';
import { firstMissing } from '../../lib/missing.js';
import { useNavigate, useParams } from 'react-router';
import { api, assetUrl } from '../../lib/api.js';
import { useApi, useBusy, useDraft } from '../../lib/hooks.js';
import { baht, date, dateTime, PAYMENT_LABEL, qty } from '../../lib/format.js';
import { healthAnswerRows, healthSourceText } from '../../lib/tables-health.js';
import { cardSummary } from '../../lib/packages.js';
import { AllergyBanner, BirthdayTag, Empty, ErrorText, Field, Modal, PageHeader, PhotoThumb, Spinner, useDialog, useToast, WhyDisabled } from '../../components/ui.jsx';

export default function CustomerProfile() {
  const { id } = useParams();
  const { data: c, error, reload } = useApi(`/customers/${id}`);
  const [edit, setEdit] = useState(false);
  const [sell, setSell] = useState(false);
  const { ask } = useDialog();
  const toast = useToast();
  if (!c) return <Spinner error={error} onRetry={reload} backTo="/customers" backLabel="← กลับรายชื่อลูกค้า" />;

  const resetPassword = async () => {
    const pw = await ask({ title: 'ตั้งรหัสผ่านใหม่ให้ลูกค้า', message: 'ใช้เมื่อลูกค้าลืมรหัสผ่าน ตรวจสอบตัวตน (ชื่อ/เบอร์) ก่อนตั้งรหัส แล้วแจ้งรหัสใหม่ให้ลูกค้า', label: 'รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)', minLength: 6, okText: 'ตั้งรหัสใหม่' });
    if (!pw) return;
    try { await api(`/customers/${c.customer_id}/reset-password`, { method: 'POST', body: { password: pw } }); toast('ตั้งรหัสผ่านใหม่แล้ว แจ้งรหัสนี้ให้ลูกค้า'); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="space-y-4">
      <PageHeader title={<>{c.customer_name} <BirthdayTag today={c.birthday_today} month={c.birthday_month} /></>} subtitle={`${c.phone} · วันเกิด ${date(c.dob)} ${c.has_account ? '· ลงทะเบียนผ่าน QR แล้ว' : ''}`}
        actions={<>{c.has_account && <button className="btn-secondary" onClick={resetPassword}>ตั้งรหัสผ่านใหม่</button>}<button className="btn-secondary" onClick={() => setSell(true)}>ขายแพ็กเกจ</button><button className="btn-primary" onClick={() => setEdit(true)}>แก้ไขข้อมูล</button></>} />
      <AllergyBanner allergies={c.allergy_alert} />
      {c.no_show?.count > 0 && <p role="note" className="rounded-xl bg-orange-50 p-3 text-sm text-orange-900">เคยไม่มาตามนัด {c.no_show.count} ครั้ง (ล่าสุด {date(c.no_show.last_at)})</p>}
      {c.notes && <div className="card text-sm"><b>บันทึกส่วนตัว:</b> {c.notes}</div>}
      <MemberInfo c={c} />
      <HealthRecords records={c.health_records || []} />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <h2 className="mb-3 font-semibold">ประวัติทำผม</h2>
          {c.history.length === 0 && <Empty>ยังไม่มีประวัติ</Empty>}
          <div className="space-y-3">
            {c.history.map((h) => (
              <div key={h.history_id} className="rounded-lg border border-stone-200 p-3 text-sm">
                <div className="flex justify-between"><b>{h.preset_name || 'บริการ'}</b><span className="text-stone-500">{dateTime(h.created_at)} · {h.staff_name}</span></div>
                <div className="mt-1 text-stone-600">{h.formula_notes}</div>
                {h.hair_condition && <div className="mt-1"><b>สภาพผม / โน้ต:</b> {h.hair_condition}</div>}
                {h.chemicals.length > 0 && <div className="mt-1 text-sm text-stone-700">เคมีที่ใช้: {h.chemicals.map((x) => `${x.product_name} ${qty(x.quantity_used, x.unit)}`).join(', ')}</div>}
                {(h.before_photo_url || h.after_photo_url) && (
                  <div className="mt-2 flex gap-2">
                    {h.before_photo_url && <figure><PhotoThumb src={assetUrl(h.before_photo_url)} label="รูปก่อนทำ" /><figcaption className="text-xs">Before</figcaption></figure>}
                    {h.after_photo_url && <figure><PhotoThumb src={assetUrl(h.after_photo_url)} label="รูปหลังทำ" /><figcaption className="text-xs">After</figcaption></figure>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
        <section className="card h-fit">
          <h2 className="mb-3 font-semibold">แพ็กเกจ (Voucher)</h2>
          {c.vouchers.length === 0 && <Empty>ไม่มี</Empty>}
          {c.vouchers.map((v) => (
            <div key={v.customer_voucher_id} className={`mb-2 rounded-lg border p-3 text-sm ${v.usable ? 'border-emerald-200 bg-emerald-50' : 'border-stone-200 opacity-60'}`}>
              <div className="font-medium">{v.voucher_name}</div>
              <div>{cardSummary(v)}</div>
              {!v.legacy && <div>ใช้ไปแล้ว {v.used_count} จาก {v.total_uses} ครั้ง · มูลค่า {baht(v.used_value)}</div>}
              {v.description && <div className="text-xs text-stone-600">{v.description}</div>}
              <div className="text-xs text-stone-500">หมดอายุ {date(v.expired_at)}</div>
              {v.uses_history?.length > 0 && <div className="text-xs text-stone-500">ใช้เมื่อ: {v.uses_history.map((u) => date(u.used_at)).join(', ')}</div>}
            </div>
          ))}
        </section>
      </div>
      <EditCustomer open={edit} c={c} onClose={() => setEdit(false)} onSaved={reload} />
      <SellVoucher open={sell} customerId={c.customer_id} onClose={() => setSell(false)} onSaved={reload} />
    </div>
  );
}

// การยินยอมลงรูป/วิดีโอในสื่อของร้าน (กรอกตอนสมัครผ่านเว็บลูกค้า) — ช่างต้องดูก่อนโพสต์รูป Before/After
const MEDIA_CONSENT = {
  review: { text: 'ลงรูปเห็นหน้าได้ (ส่งให้ลูกค้าดูก่อน)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  anonymous: { text: 'ลงรูปได้แบบไม่เห็นหน้า', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  none: { text: 'ไม่อนุญาตให้ลงรูป', cls: 'bg-red-50 text-red-700 border-red-200' },
};

/** ข้อมูลที่ลูกค้ากรอกเองจากเว็บลูกค้า — แสดงเฉพาะช่องที่มีค่า */
function MemberInfo({ c }) {
  const address = [c.address, c.subdistrict, c.district, c.province].filter(Boolean).join(', ');
  const rows = [
    ['ชื่อเล่น', c.nickname], ['อีเมล', c.email], ['LINE', c.line_id], ['Facebook', c.facebook],
    ['อาชีพ', c.occupation], ['ที่ทำงาน/สถานศึกษา', c.workplace], ['ที่อยู่', address],
    ['รู้จักร้านจาก', c.discovery_source], ['ผู้แนะนำ', c.referrer_name],
  ].filter(([, v]) => v);
  const consent = MEDIA_CONSENT[c.media_consent];
  return (
    <div className="card space-y-2 text-sm">
      <span className={`inline-block rounded-full border px-3 py-1 text-xs font-medium ${consent ? consent.cls : 'border-stone-200 bg-stone-50 text-stone-600'}`}>
        📷 {consent ? consent.text : 'ยังไม่ได้ระบุเรื่องลงรูป'}
      </span>
      {rows.length > 0 && (
        <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
          {rows.map(([k, v]) => <div key={k}><dt className="inline text-stone-500">{k}: </dt><dd className="inline">{v}</dd></div>)}
        </dl>
      )}
    </div>
  );
}

const customerForm = (c) => ({ customer_name: c.customer_name, phone: c.phone, dob: c.dob || '', address: c.address || '', allergies: c.allergies || '', notes: c.notes || '' });

function EditCustomer({ open, c, onClose, onSaved }) {
  const [f, setF, dirty] = useDraft();
  const [err, setErr] = useState(null);
  // เปิดกล่อง = เริ่มจากข้อมูลปัจจุบันของลูกค้า · ปิดโดยไม่บันทึก = ทิ้งที่พิมพ์ไว้ (ไม่ค้างไปถึงตอนเปิดครั้งหน้า)
  useEffect(() => { setF(open ? customerForm(c) : null); setErr(null); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const v = f || customerForm(c);
  const set = (k) => (e) => setF({ ...v, [k]: e.target.value });
  const [busy, run] = useBusy();
  const save = async () => {
    try { await api(`/customers/${c.customer_id}`, { method: 'PUT', body: v }); onSaved(); onClose(); } catch (e) { setErr(e); }
  };
  return (
    <Modal open={open} title="แก้ไขข้อมูลลูกค้า" onClose={onClose} dirty={dirty}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
        <Field label="ชื่อ-นามสกุล"><input className="input" value={v.customer_name} onChange={set('customer_name')} /></Field>
        <Field label="เบอร์โทร"><input className="input" value={v.phone} onChange={set('phone')} /></Field>
        <Field label="วันเกิด"><input className="input" type="date" value={v.dob} onChange={set('dob')} /></Field>
        <Field label="ที่อยู่"><textarea className="input" rows={2} value={v.address} onChange={set('address')} /></Field>
        <Field label="ประวัติแพ้สารเคมี" hint="ถ้าไม่แพ้ ไม่ต้องกรอก"><textarea className="input border-red-500" rows={2} value={v.allergies} onChange={set('allergies')} /></Field>
        <Field label="บันทึกส่วนตัว"><textarea className="input" rows={2} value={v.notes} onChange={set('notes')} /></Field>
        <ErrorText error={err} />
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
      </form>
    </Modal>
  );
}

const EMPTY_SALE = { voucher_id: '', payment_method: 'CASH' };

/** QR พร้อมเพย์ตามราคาแพ็กเกจ — key ตามแพ็กเกจ เพื่อไม่ให้ QR ของราคาเก่าค้างอยู่ */
function PackageQr({ voucher }) {
  const { data, error, reload } = useApi(`/vouchers/${voucher.voucher_id}/promptpay`);
  if (!data) return <Spinner error={error} onRetry={reload} />;
  return (
    <div className="text-center">
      <img alt="PromptPay QR" src={data.dataUrl} className="mx-auto w-56" />
      <div className="text-sm text-stone-600">สแกนจ่าย {baht(voucher.price)} · PromptPay {data.promptpayId}</div>
    </div>
  );
}

function SellVoucher({ open, customerId, onClose, onSaved }) {
  const vouchers = useApi(open ? '/vouchers' : null);
  const [f, setF] = useState(EMPTY_SALE);
  const nav = useNavigate();
  const [err, setErr] = useState(null);
  const toast = useToast();
  const v = vouchers.data?.find((x) => String(x.voucher_id) === f.voucher_id);
  const [busy, run] = useBusy();
  const save = async () => {
    setErr(null);
    try {
      const card = await api(`/customers/${customerId}/vouchers`, { method: 'POST', body: { ...f, voucher_id: Number(f.voucher_id) } });
      toast('ขายแพ็กเกจแล้ว'); onSaved(); close(); nav(`/receipt/${card.sold_order_id}`);
    } catch (e) { setErr(e); }
  };
  const close = () => { setF(EMPTY_SALE); setErr(null); onClose(); };
  return (
    <Modal open={open} title="ขายแพ็กเกจ" onClose={close} dirty={Boolean(f.voucher_id)}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
        <Field label="แพ็กเกจ">
          <select className="input" value={f.voucher_id} onChange={(e) => setF({ ...f, voucher_id: e.target.value })}>
            <option value="">— เลือก —</option>
            {vouchers.data?.map((x) => <option key={x.voucher_id} value={x.voucher_id}>{x.voucher_name} ({baht(x.price)})</option>)}
          </select>
        </Field>
        {v && (
          <div className="rounded-lg bg-stone-50 p-3 text-sm" role="status">
            <div className="font-medium">{v.service_name} × {v.uses} ครั้ง · อายุ {v.validity_months} เดือน</div>
            <div>ราคา {baht(v.price)}{Number(v.regular_price) > Number(v.price) && ` (ราคาปกติ ${baht(v.regular_price)})`}</div>
            {v.description && <div className="text-xs text-stone-600">{v.description}</div>}
          </div>
        )}
        <Field label="ชำระโดย">
          <select className="input" value={f.payment_method} onChange={(e) => setF({ ...f, payment_method: e.target.value })}>
            {['CASH', 'TRANSFER', 'PROMPTPAY'].map((m) => <option key={m} value={m}>{PAYMENT_LABEL[m]}</option>)}
          </select>
        </Field>
        {v && Number(v.price) > 0 && f.payment_method === 'PROMPTPAY' && <PackageQr key={v.voucher_id} voucher={v} />}
        <ErrorText error={err} />
        <div>
          <button type="submit" className="btn-primary w-full" disabled={busy || !v}>{busy ? 'กำลังบันทึก…' : 'ยืนยันการขาย'}{!busy && v && <span className="font-normal"> · {baht(v.price)} {PAYMENT_LABEL[f.payment_method]}</span>}</button>
          <WhyDisabled reason={firstMissing([[v, 'เลือกแพ็กเกจ Voucher ก่อน']])} />
        </div>
      </form>
    </Modal>
  );
}

const healthStamp = (r) => `${healthSourceText(r.source)} · ยินยอมเมื่อ ${dateTime(r.consented_at)}`;

function HealthAnswers({ record }) {
  const rows = healthAnswerRows(record.answers);
  if (!rows.length) return <p className="text-sm text-stone-600">ไม่ได้ตอบ</p>;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
      {rows.map(([q, a]) => <div key={q} className="contents"><dt className="text-stone-600">{q}</dt><dd>{a}</dd></div>)}
    </dl>
  );
}

/** ข้อมูลสุขภาพที่ลูกค้าแจ้งเอง (อ่านอย่างเดียว): ฉบับล่าสุด + ฉบับก่อนหน้าพร้อมวันที่ยินยอม — ช่องประวัติแพ้ของพนักงานแก้แยกได้ตามเดิม */
function HealthRecords({ records }) {
  if (!records.length) return null;
  const [latest, ...older] = records;
  return (
    <section className="card">
      <h2 className="mb-1 font-semibold">ข้อมูลสุขภาพที่ลูกค้าแจ้ง</h2>
      <p className="mb-3 text-xs text-stone-600">{healthStamp(latest)}</p>
      <HealthAnswers record={latest} />
      {older.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm text-brand-700">ฉบับก่อนหน้า ({older.length})</summary>
          <div className="mt-2 space-y-3">
            {older.map((r) => (
              <div key={r.record_id} className="rounded-lg border border-stone-200 p-3">
                <p className="mb-2 text-xs text-stone-600">{healthStamp(r)}</p>
                <HealthAnswers record={r} />
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
