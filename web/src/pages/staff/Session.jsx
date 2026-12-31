import { useEffect, useRef, useState } from 'react';
import { firstMissing } from '../../lib/missing.js';
import { Link, useNavigate, useParams } from 'react-router';
import { api, assetUrl } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { baht, minutes, PAYMENT_LABEL, qty, time } from '../../lib/format.js';
import { orderPresetsForBooking, visiblePresets } from '../../lib/presets.js';
import { formulaChanges, formulaError } from '../../lib/formula.js';
import { autoVoucher, cardSummary } from '../../lib/packages.js';
import { cashStatus, paymentBody, splitPayments } from '../../lib/payment.js';
import { defaultStylist } from '../../lib/stylist.js';
import { mediaConsent } from '../../lib/consent.js';
import { voidLine } from '../../lib/bills.js';
import { birthdayPromoWarning } from '../../lib/birthday.js';
import { useUnsavedGuard } from '../../components/useUnsavedGuard.js';
import { CHOOSE_STYLIST, StylistSelect, useAskStylist } from '../../components/StylistSelect.jsx';
import { AllergyBanner, BirthdayTag, ErrorText, Field, Modal, PhotoModal, Spinner, useDialog, useToast, WhyDisabled } from '../../components/ui.jsx';

const AVAIL = {
  OK: 'border-stone-200 hover:border-brand-400 hover:bg-brand-50',
  LOW: 'border-amber-300 bg-amber-50 hover:bg-amber-100',
  BLOCKED: 'border-red-200 bg-red-50 opacity-70',
};

export default function SessionPage() {
  const { id } = useParams();
  const { data: s, error, reload } = useApi(`/sessions/${id}`, { intervalMs: 10000 }); // ช่างใช้มือถือ หน้าร้านใช้อีกเครื่อง: เห็นรายการของกันและกัน
  const presets = useApi('/presets', { intervalMs: 30000 });
  const [confirm, setConfirm] = useState(null);
  const [checkout, setCheckout] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [formulaLine, setFormulaLine] = useState(null);
  const [move, setMove] = useState(false);
  const askStylist = useAskStylist();
  const unsaved = useRef(new Map()); // history_id → ฟังก์ชันบันทึกโน้ต/รูปที่ค้าง
  const [saving, runCheckout] = useBusy();
  const { can } = useAuth();
  const toast = useToast();
  const { ask } = useDialog();
  const nav = useNavigate();

  if (!s) return <Spinner error={error} onRetry={reload} backTo="/tables" backLabel="← กลับหน้าโต๊ะ" />;
  const open = s.status === 'OPEN';
  const bookedIds = s.booked_services.map((x) => x.service_id);
  const keepIds = [...bookedIds, ...s.package_service_ids]; // บริการที่เลิกทำแล้วแต่ลูกค้าคนนี้ยังมีสิทธิ์
  const presetList = orderPresetsForBooking(visiblePresets(presets.data, keepIds), bookedIds);
  const noPreset = s.booked_services.filter((b) => !presets.data?.some((p) => p.service_id === b.service_id));
  // โน้ต/รูปที่ยังไม่บันทึก: กดเช็คบิล = บันทึกให้ก่อน (จ่ายเสร็จแล้วออกจากหน้านี้ ข้อมูลจะหาย) บันทึกไม่ได้ = ไม่ไปต่อ
  const openCheckout = () => runCheckout(async () => {
    for (const save of [...unsaved.current.values()]) if (!(await save())) return;
    setCheckout(true);
  });

  const removeLine = async (line) => {
    const isProduct = line.item_type !== 'SERVICE';
    const reason = await ask({ title: `ยกเลิกรายการ ${line.preset_name || line.service_name || line.product_name}`, message: isProduct ? `สินค้า ${Number(line.quantity)} ชิ้นจะกลับเข้าสต๊อกทันที ถ้าของเสียหรือเปิดใช้แล้ว ให้ตัดเป็นของเสียที่หน้าสต๊อก` : 'สต๊อกที่ตัดไปจะถูกคืน', label: 'เหตุผล', okText: 'ยกเลิกรายการ', danger: true });
    if (!reason) return;
    try { await api(`/sessions/${id}/lines/${line.order_detail_id}`, { method: 'DELETE', body: { reason } }); toast('ยกเลิกรายการและคืนสต๊อกแล้ว'); reload(); presets.reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const changeLineStaff = async (line) => {
    const staffId = await askStylist({ title: `ช่างของ ${line.preset_name || line.service_name || line.product_name}`, message: 'ยอดงานและค่าคอมมิชชันของรายการนี้จะย้ายไปเป็นของช่างที่เลือก', current: line.staff_id });
    if (!staffId || staffId === line.staff_id) return;
    try { await api(`/sessions/${id}/lines/${line.order_detail_id}/staff`, { method: 'PUT', body: { staff_id: staffId } }); toast('เปลี่ยนช่างของรายการแล้ว'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const cancelSession = async () => {
    const reason = await ask({ title: 'ยกเลิก Session นี้?', label: 'เหตุผล', okText: 'ยกเลิก Session', danger: true });
    if (!reason) return;
    try { await api(`/sessions/${id}/cancel`, { method: 'POST', body: { reason } }); nav('/tables'); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {s.table_number ? <Link to="/tables" className="text-sm text-brand-600">← กลับหน้าโต๊ะ</Link> : <Link to="/orders" className="text-sm text-brand-600">← กลับหน้าบิล</Link>}
          <h1 className="text-2xl font-bold">{s.table_number ? `โต๊ะ ${s.table_number}` : `แก้ไขบิล ${s.corrects?.receipt_no || ''}`} · <Link className="hover:underline" to={`/customers/${s.customer_id}`}>{s.customer_name}</Link> <BirthdayTag today={s.birthday_today} month={s.birthday_month} /></h1>
          <p className="text-sm text-stone-500">ช่าง {s.staff_name} · {s.phone} · ⏱ {minutes(s.elapsed_minutes)} {!open && `· ${s.status}`}</p>
        </div>
        {open && (
          <div className="flex flex-wrap gap-2">
            {s.table_number && <button className="btn-secondary" onClick={() => setMove(true)}>ย้ายโต๊ะ / เปลี่ยนช่าง</button>}
            {s.lines.length === 0 && <button className="btn-secondary" onClick={cancelSession}>ยกเลิก Session</button>}
            <button className="btn-primary btn-lg" disabled={s.lines.length === 0 || saving} onClick={openCheckout}>เช็คบิล {baht(s.total_amount)}</button>
          </div>
        )}
      </div>

      {s.corrects && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" role="status">
          <b>บิลแก้ไขของ {s.corrects.receipt_no}</b> — {voidLine(s.corrects)} · แก้รายการแล้วกดเช็คบิลเพื่อรับเงินใหม่
        </div>
      )}
      <AllergyBanner allergies={s.allergy_alert} />
      <span className={`inline-block rounded-full border px-3 py-1 text-xs font-medium ${mediaConsent(s.media_consent).cls}`}>📷 {mediaConsent(s.media_consent).text}</span>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          {open && (
            <section className="card">
              <h2 className="mb-3 font-semibold">เลือก Preset บริการ <span className="text-sm font-normal text-stone-600">(ระบบตัดสต๊อกอัตโนมัติเมื่อยืนยัน)</span></h2>
              {(bookedIds.length > 0 || s.booked_note) && (
                <div className="mb-3 rounded-xl border border-brand-300 bg-brand-50 p-3 text-sm" role="status">
                  <span aria-hidden="true">📅 </span><b>ลูกค้าจอง: {s.booked_services.map((x) => x.service_name).join(', ') || 'ไม่ได้ระบุบริการ'}</b>{s.booked_time && <span className="text-stone-600"> · นัด {time(s.booked_time)}</span>}
                  {s.booked_note && <div className="mt-1">📝 {s.booked_note}</div>}
                  {presets.data && noPreset.length > 0 && <div className="mt-1 text-stone-600">{noPreset.length < bookedIds.length ? `${noPreset.map((x) => x.service_name).join(', ')}: ` : ''}ยังไม่มี Preset ของบริการนี้ — กด &quot;เพิ่มบริการ (ไม่ตัดสต๊อก)&quot; ด้านล่าง</div>}
                </div>
              )}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {presetList.map((p) => (
                  <button key={p.preset_id} disabled={p.availability === 'BLOCKED'} onClick={() => setConfirm(p)}
                    className={`rounded-xl border-2 p-3 text-left transition ${AVAIL[p.availability]} ${p.matchesBooking ? 'ring-2 ring-brand-500 ring-offset-1' : ''}`}>
                    {p.matchesBooking && <span className="badge mb-1 bg-brand-600 text-white">ตรงกับที่จอง</span>}
                    <div className="font-semibold">{p.preset_name}</div>
                    <div className="text-sm text-stone-500">{p.service_name} · {baht(p.service_price)}</div>
                    <div className="mt-1 text-xs text-stone-600">{p.items.map((i) => `${i.product_name} ${qty(i.quantity_used, i.unit)}`).join(' · ')}</div>
                    {p.availability === 'LOW' && <div className="mt-1 text-xs font-medium text-amber-700">⚠️ มีสินค้าใกล้หมด</div>}
                    {p.availability === 'BLOCKED' && <div className="mt-1 text-xs font-medium text-red-700">⛔ สต๊อกไม่พอ</div>}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn-secondary" onClick={() => setServiceOpen(true)}>+ เพิ่มบริการ (ไม่ตัดสต๊อก)</button>
                <button className="btn-secondary" onClick={() => setProductOpen(true)}>+ ขายสินค้าหน้าร้าน</button>
              </div>
            </section>
          )}

          <section className="card">
            <h2 className="mb-3 font-semibold">ประวัติบริการใน Session นี้ (บันทึกโน้ต + รูป Before/After)</h2>
            {s.history.length === 0 && <div className="text-sm text-stone-600">ยังไม่มีรายการ</div>}
            <div className="space-y-3">{s.history.map((h) => <HistoryEditor key={h.history_id} h={h} onSaved={reload} unsaved={unsaved.current} />)}</div>
          </section>
        </div>

        <section className="card h-fit lg:col-span-2">
          <h2 className="mb-3 font-semibold">รายการในบิล</h2>
          {s.lines.length === 0 && <div className="text-sm text-stone-600">ยังไม่มีรายการ</div>}
          <ul className="divide-y divide-stone-100">
            {s.lines.map((l) => (
              <li key={l.order_detail_id} className="flex items-center justify-between py-2 text-sm">
                <div>
                  <div className="font-medium">{l.preset_name || l.service_name || l.product_name}{l.quantity > 1 && ` × ${l.quantity}`}</div>
                  <div className="text-xs text-stone-500">{l.item_type === 'SERVICE' ? 'บริการ' : 'สินค้า'} · {l.staff_name}</div>
                  {l.formula?.length > 0 && <div className="mt-0.5 text-xs text-stone-600">{l.formula.map((f) => `${f.product_name} ${qty(f.quantity_used, f.unit)}`).join(' · ')}</div>}
                  {open && l.formula?.length > 0 && <button className="mt-1 text-xs font-medium text-brand-600 underline" onClick={() => setFormulaLine(l)}>แก้ไขสูตร</button>}
                </div>
                <div className="flex items-center gap-2">
                  <span>{baht(l.subtotal)}</span>
                  {open && can('manager') && <button className="btn-link" onClick={() => changeLineStaff(l)}>เปลี่ยนช่าง</button>}
                  {open && can('manager') && <button className="btn-link-danger" onClick={() => removeLine(l)}>ยกเลิก</button>}
                </div>
              </li>
            ))}
          </ul>
          {open && s.lines.length > 0 && !can('manager') && <p className="mt-2 rounded-lg bg-stone-50 p-2 text-xs text-stone-600">เลือกผิดรายการ? ให้ผู้จัดการ (Manager) เปิดหน้านี้แล้วเอารายการออกให้ สต๊อกจะคืนอัตโนมัติ</p>}
          <div className="mt-3 flex justify-between border-t border-stone-200 pt-3 font-semibold"><span>รวม</span><span>{baht(s.total_amount)}</span></div>
          {!open && s.order_id && <Link className="btn-secondary mt-3 w-full" to={`/receipt/${s.order_id}`}>ดูใบเสร็จ</Link>}
        </section>
      </div>

      <ConfirmPreset preset={confirm} session={s} onClose={() => setConfirm(null)} onDone={() => { reload(); presets.reload(); }} />
      <FormulaEditor line={formulaLine} sessionId={id} onClose={() => setFormulaLine(null)} onSaved={() => { reload(); presets.reload(); }} />
      <MoveSession open={move} session={s} onClose={() => setMove(false)} onDone={reload} />
      <ProductSale open={productOpen} session={s} onClose={() => setProductOpen(false)} onDone={reload} />
      <ServiceAdd open={serviceOpen} session={s} bookedIds={bookedIds} keepIds={keepIds} onClose={() => setServiceOpen(false)} onDone={reload} />
      <Checkout open={checkout} session={s} onClose={() => setCheckout(false)} onStale={reload} />
    </div>
  );
}

/** ช่างที่ทำรายการนี้ (ยอดงาน/ค่าคอม) — เริ่มจากช่างของโต๊ะ เปลี่ยนได้ทุกครั้ง; ปิดกล่องแล้วกลับไปเป็นช่างของโต๊ะ */
function useLineStylist(open, session) {
  const { user } = useAuth();
  const staff = useApi(open ? '/staff?active=1' : null);
  const [picked, setPicked] = useState('');
  useEffect(() => { if (!open) setPicked(''); }, [open]);
  const ready = Boolean(staff.data || staff.error); // โหลดรายชื่อไม่ได้: ยังลงงานให้ช่างของโต๊ะได้
  const value = picked || (ready ? defaultStylist(user, session.staff_id, staff.data) : '');
  return { staffId: value ? Number(value) : null, missing: ready && !value, field: <StylistSelect label="ช่างที่ทำ" hint="ยอดงานและค่าคอมมิชชันเป็นของช่างคนนี้" value={value} onChange={setPicked} staff={staff.data} /> };
}

/** ย้ายลูกค้าไปโต๊ะอื่น หรือเปลี่ยนช่างที่ดูแล — งานที่ลงไว้แล้วยังเป็นของช่างเดิม เว้นแต่ผู้จัดการเลือกย้าย */
function MoveSession({ open, session, onClose, onDone }) {
  const tables = useApi(open ? '/tables' : null);
  const staff = useApi(open ? '/staff?active=1' : null);
  const { can } = useAuth();
  const [f, setF] = useState({});
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const toast = useToast();
  const close = () => { setF({}); setErr(null); onClose(); };
  const table = f.table ?? session.table_number, staffId = f.staff ?? String(session.staff_id ?? '');
  const body = { ...(table !== session.table_number ? { table_number: table } : {}), ...(staffId && staffId !== String(session.staff_id) ? { staff_id: Number(staffId) } : {}) };
  const same = Object.keys(body).length === 0;
  const save = async () => {
    setErr(null);
    try {
      const r = await api(`/sessions/${session.session_id}`, { method: 'PATCH', body: { ...body, ...(body.staff_id && f.lines ? { move_lines: true } : {}) } });
      toast(r.warning || 'บันทึกแล้ว', r.warning ? 'warning' : undefined); onDone(); close();
    } catch (e) { setErr(e); }
  };
  return (
    <Modal open={open} title="ย้ายโต๊ะ / เปลี่ยนช่าง" onClose={close} dirty={!same}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
        <Field label="โต๊ะ" hint="แสดงเฉพาะโต๊ะที่ไม่มีลูกค้านั่งอยู่"><select className="input" value={table || ''} onChange={(e) => setF({ ...f, table: e.target.value })}>
          <option value={session.table_number || ''}>{session.table_number} (โต๊ะตอนนี้)</option>
          {tables.data?.filter((t) => t.status !== 'BUSY' && t.table_number !== session.table_number).map((t) => <option key={t.table_number} value={t.table_number}>{t.table_number}{t.display_name ? ` — ${t.display_name}` : ''}{t.status === 'RESERVED' ? ' (มีจองไว้)' : ''}</option>)}
        </select></Field>
        <StylistSelect value={staff.data?.some((x) => String(x.staff_id) === staffId) ? staffId : ''} onChange={(v) => setF({ ...f, staff: v })} staff={staff.data} />
        {body.staff_id && session.lines.length > 0 && (can('manager')
          ? <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={Boolean(f.lines)} onChange={(e) => setF({ ...f, lines: e.target.checked })} /> ย้ายงานที่ลงไว้แล้ว {session.lines.length} รายการให้ช่างคนใหม่ด้วย (ค่าคอมมิชชันย้ายตาม)</label>
          : <p className="rounded-lg bg-stone-50 p-2 text-sm text-stone-700">งานที่ลงไว้แล้วยังเป็นของช่างเดิม ช่างคนใหม่ได้เฉพาะงานที่ลงหลังจากนี้</p>)}
        <ErrorText error={err} />
        <div>
          <button type="submit" className="btn-primary w-full" disabled={busy || same}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
          <WhyDisabled reason={same ? 'เลือกโต๊ะหรือช่างใหม่ก่อน' : null} />
        </div>
      </form>
    </Modal>
  );
}

/** P4.2 → P4.3: แสดงผลตรวจสต๊อกก่อนกดยืนยัน */
function ConfirmPreset({ preset, session, onClose, onDone }) {
  const by = useLineStylist(Boolean(preset), session);
  const [check, setCheck] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    setCheck(null); setErr(null);
    if (preset) api(`/presets/${preset.preset_id}/check`).then(setCheck).catch(setErr);
  }, [preset]);

  const apply = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api(`/sessions/${session.session_id}/presets`, { method: 'POST', body: { preset_id: preset.preset_id, staff_id: by.staffId } });
      toast(`ตัดสต๊อก ${r.deducted.length} รายการเรียบร้อย`);
      r.alerts.forEach((a) => toast(`${a.level === 'CRITICAL' ? '⛔ หมด' : '⚠️ ใกล้หมด'}: ${a.product_name} เหลือ ${a.stock_at} ${a.unit}`, 'warning'));
      onDone(); onClose();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };

  return (
    <Modal open={Boolean(preset)} title={`ยืนยัน ${preset?.preset_name || ''}`} onClose={onClose}>
      {!check && !err && <Spinner />}
      {check && (
        <table className="table mb-4">
          <thead><tr><th scope="col">สินค้า</th><th scope="col" className="text-right">ใช้</th><th scope="col" className="text-right">คงเหลือหลังตัด</th></tr></thead>
          <tbody>
            {check.items.map((i) => (
              <tr key={i.product_id} className={i.status === 'ERROR' ? 'bg-red-50' : i.status === 'WARNING' ? 'bg-amber-50' : ''}>
                <td>{i.product_name}</td>
                <td className="text-right">{qty(i.quantity_used, i.unit)}</td>
                <td className="text-right">{i.status === 'ERROR' ? <b className="text-red-600">ไม่พอ ({qty(i.current_stock, i.unit)})</b> : qty(i.stock_after, i.unit)}{i.status === 'WARNING' && ' ⚠️'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {check?.can_apply && by.field}
      <ErrorText error={err} />
      <button className="btn-primary btn-lg mt-3 w-full" disabled={!check?.can_apply || busy || !by.staffId} onClick={apply}>
        {busy ? 'กำลังตัดสต๊อก…' : check && !check.can_apply ? 'สต๊อกไม่พอ ไม่สามารถยืนยันได้' : 'ยืนยันและตัดสต๊อก'}
      </button>
      <WhyDisabled reason={check?.can_apply && by.missing ? CHOOSE_STYLIST : null} />
    </Modal>
  );
}

/** เพิ่มบริการที่ไม่มี Preset (เช่น ตัดผม): ราคาตามเมนู ไม่ตัดสต๊อก — บริการที่ลูกค้าจองขึ้นก่อน */
function ServiceAdd({ open, session, bookedIds, keepIds, onClose, onDone }) {
  const services = useApi(open ? '/services?all=1' : null);
  const by = useLineStylist(open, session);
  const [q, setQ] = useState('');
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const toast = useToast();
  const term = q.trim().toLowerCase();
  const list = (services.data || [])
    .filter((x) => x.is_active || keepIds.includes(x.service_id))
    .filter((x) => !term || `${x.service_name} ${x.category_name || ''}`.toLowerCase().includes(term))
    .sort((a, b) => bookedIds.includes(b.service_id) - bookedIds.includes(a.service_id));
  const add = (x) => run(async () => {
    setErr(null);
    try {
      await api(`/sessions/${session.session_id}/services`, { method: 'POST', body: { service_id: x.service_id, staff_id: by.staffId } });
      toast(`เพิ่ม ${x.service_name} ในบิลแล้ว`); setQ(''); onDone(); onClose();
    } catch (e) { setErr(e); }
  });
  return (
    <Modal open={open} title="เพิ่มบริการ (ไม่ตัดสต๊อก)" onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-stone-600">สำหรับบริการที่ไม่ใช้สินค้า เช่น ตัดผม สระไดร์ — ราคาตามเมนู ถ้าบริการใช้สินค้าให้เลือก Preset แทน</p>
        {by.field}
        <WhyDisabled reason={by.missing ? CHOOSE_STYLIST : null} />
        <Field label="ค้นหาบริการ"><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ชื่อบริการหรือหมวด" /></Field>
        {!services.data && <Spinner error={services.error} onRetry={services.reload} />}
        <ul className="max-h-80 divide-y divide-stone-100 overflow-y-auto">
          {list.map((x) => (
            <li key={x.service_id}>
              <button type="button" className="flex w-full items-center justify-between gap-2 p-2 text-left text-sm hover:bg-brand-50" disabled={busy || !by.staffId} onClick={() => add(x)}>
                <span>
                  {bookedIds.includes(x.service_id) && <span className="badge mr-1 bg-brand-600 text-white">ตรงกับที่จอง</span>}
                  <span className="font-medium">{x.service_name}</span>
                  {x.category_name && <span className="text-xs text-stone-500"> · {x.category_name}</span>}
                </span>
                <span>{baht(x.price)}</span>
              </button>
            </li>
          ))}
          {services.data && list.length === 0 && <li className="p-2 text-sm text-stone-600">ไม่พบบริการ</li>}
        </ul>
        <ErrorText error={err} />
      </div>
    </Modal>
  );
}

function ProductSale({ open, session, onClose, onDone }) {
  const by = useLineStylist(open, session);
  const products = useApi(open ? '/products' : null);
  const [pid, setPid] = useState('');
  const [n, setN] = useState(1);
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const sale = async () => {
    setErr(null);
    try { await api(`/sessions/${session.session_id}/products`, { method: 'POST', body: { product_id: Number(pid), quantity: Number(n), staff_id: by.staffId } }); onDone(); close(); } catch (e) { setErr(e); }
  };
  // ปิดกล่อง = ล้างค่าที่เลือกไว้ ไม่ให้ค้างไปขายซ้ำตอนเปิดครั้งหน้า
  const close = () => { setPid(''); setN(1); setErr(null); onClose(); };
  return (
    <Modal open={open} title="ขายสินค้าหน้าร้าน" onClose={close} dirty={Boolean(pid)}>
      <div className="space-y-3">
        <Field label="สินค้า">
          <select className="input" value={pid} onChange={(e) => setPid(e.target.value)}>
            <option value="">— เลือก —</option>
            {products.data?.filter((p) => p.price > 0).map((p) => <option key={p.product_id} value={p.product_id}>{p.product_name} ({baht(p.price)}) คงเหลือ {qty(p.current_stock, p.unit)}</option>)}
          </select>
        </Field>
        <Field label="จำนวน"><input className="input" type="number" min={1} value={n} onChange={(e) => setN(e.target.value)} /></Field>
        {by.field}
        <ErrorText error={err} />
        <div>
          <button className="btn-primary w-full" disabled={busy || !pid || !by.staffId} onClick={() => run(sale)}>{busy ? 'กำลังบันทึก…' : 'เพิ่มในบิล'}</button>
          <WhyDisabled reason={firstMissing([[pid, 'เลือกสินค้าก่อน'], [!by.missing, CHOOSE_STYLIST]])} />
        </div>
      </div>
    </Modal>
  );
}

const r2 = (n) => Math.round(Number(n) * 100) / 100;

/** แก้สูตรระหว่างทำ: สต๊อกขยับตามส่วนต่าง ยอดบิลไม่เปลี่ยน (ทุกการแก้มี audit) */
function FormulaEditor({ line, sessionId, onClose, onSaved }) {
  const products = useApi(line ? '/products' : null);
  const [rows, setRows] = useState([]);
  const [add, setAdd] = useState('');
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const toast = useToast();
  useEffect(() => {
    if (!line) return;
    setRows(line.formula.map((f) => ({ product_id: f.product_id, product_name: f.product_name, unit: f.unit, quantity: String(f.quantity_used) })));
    setAdd(''); setErr(null);
  }, [line]);
  if (!line) return null;

  const changes = formulaChanges(line.formula, rows);
  const invalid = formulaError(rows);
  const short = new Map((err?.code === 'INSUFFICIENT_STOCK' ? err.details || [] : []).map((d) => [d.product_id, d]));
  const product = (id) => products.data?.find((p) => p.product_id === id);
  const change = (id) => changes.find((c) => c.product_id === id);
  const setQty = (id, quantity) => { setErr(null); setRows((rs) => rs.map((r) => (r.product_id === id ? { ...r, quantity } : r))); };
  const step = (id, d) => setRows((rs) => rs.map((r) => (r.product_id === id ? { ...r, quantity: String(Math.max(0, r2((Number(r.quantity) || 0) + d))) } : r)));
  const remove = (id) => { setErr(null); setRows((rs) => rs.filter((r) => r.product_id !== id)); };
  const addProduct = () => {
    const p = product(Number(add));
    if (!p) return;
    setRows((rs) => [...rs, { product_id: p.product_id, product_name: p.product_name, unit: p.unit, quantity: '1' }]);
    setAdd('');
  };
  const removed = changes.filter((c) => c.to === 0 && !rows.some((r) => r.product_id === c.product_id));
  const save = async () => {
    setErr(null);
    try {
      const r = await api(`/sessions/${sessionId}/lines/${line.order_detail_id}/formula`, { method: 'PUT', body: { items: rows.map((x) => ({ product_id: x.product_id, quantity_used: Number(x.quantity) })) } });
      toast(r.changed ? 'แก้สูตรแล้ว (ยอดบิลไม่เปลี่ยน)' : 'สูตรไม่มีการเปลี่ยนแปลง');
      onSaved(); onClose();
    } catch (e) { setErr(e); }
  };
  const sign = (d, unit) => `${d > 0 ? '+' : '−'}${qty(Math.abs(d), unit)}`;
  return (
    <Modal open title={`แก้ไขสูตร: ${line.preset_name || line.service_name}`} onClose={onClose} wide dirty={changes.length > 0 || Boolean(invalid)}>
      <p className="mb-3 rounded-lg bg-brand-50 p-2 text-sm text-stone-700">ปรับปริมาณที่ใช้จริง ระบบตัดหรือคืนสต๊อกตามส่วนต่าง <b>ยอดบิลไม่เปลี่ยน</b> (ถ้าลูกค้าเพิ่มบริการอื่น ให้เลือก Preset เพิ่ม)</p>
      <ul className="divide-y divide-stone-100">
        {rows.map((r) => {
          const p = product(r.product_id); const c = change(r.product_id); const sh = short.get(r.product_id);
          const left = p ? r2(Number(p.current_stock) - (c?.delta || 0)) : null;
          return (
            <li key={r.product_id} className={`flex flex-wrap items-center gap-2 py-2 ${sh ? 'rounded bg-red-50 px-2' : ''}`}>
              <div className="min-w-0 flex-1">
                <div className="font-medium">{r.product_name}</div>
                <div className="text-xs text-stone-600">
                  {left != null && <>คงเหลือหลังแก้ {qty(left, r.unit)}</>}
                  {c && <span className={`ml-2 font-semibold ${c.delta > 0 ? 'text-amber-700' : 'text-green-700'}`}>{sign(c.delta, r.unit)}</span>}
                  {sh && <span className="ml-2 font-semibold text-red-700">สต๊อกไม่พอ (มี {qty(sh.current_stock, sh.unit)})</span>}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" className="btn-secondary h-9 w-9 px-0" aria-label={`ลด ${r.product_name}`} onClick={() => step(r.product_id, -1)}>−</button>
                <input className="input h-9 w-20 text-center" type="number" min="0" step="any" inputMode="decimal" aria-label={`จำนวน ${r.product_name} (${r.unit})`} value={r.quantity} onChange={(e) => setQty(r.product_id, e.target.value)} />
                <button type="button" className="btn-secondary h-9 w-9 px-0" aria-label={`เพิ่ม ${r.product_name}`} onClick={() => step(r.product_id, 1)}>+</button>
                <span className="w-10 text-xs text-stone-600">{r.unit}</span>
                <button type="button" className="h-9 w-9 rounded-lg text-red-600 hover:bg-red-50" aria-label={`เอา ${r.product_name} ออก`} onClick={() => remove(r.product_id)}>🗑</button>
              </div>
            </li>
          );
        })}
      </ul>
      {removed.length > 0 && <div className="mt-2 text-sm text-green-700">เอาออก: {removed.map((c) => `${c.product_name} (คืน ${qty(c.from, c.unit)})`).join(', ')}</div>}
      <div className="mt-3 flex gap-2">
        <select className="input" aria-label="เลือกสินค้าที่จะเพิ่ม" value={add} onChange={(e) => setAdd(e.target.value)}>
          <option value="">+ เพิ่มสินค้าอื่น…</option>
          {products.data?.filter((p) => !rows.some((r) => r.product_id === p.product_id)).map((p) => <option key={p.product_id} value={p.product_id}>{p.product_name} (เหลือ {qty(p.current_stock, p.unit)})</option>)}
        </select>
        <button type="button" className="btn-secondary shrink-0" disabled={!add} onClick={addProduct}>เพิ่ม</button>
      </div>
      {invalid && rows.length > 0 && <div className="mt-2 text-sm text-red-700">{invalid}</div>}
      <ErrorText error={err} />
      <button className="btn-primary mt-4 w-full" disabled={busy || Boolean(invalid) || changes.length === 0} onClick={() => run(save)}>
        {busy ? 'กำลังบันทึก…' : changes.length === 0 ? 'ยังไม่มีการเปลี่ยนแปลง' : invalid === 'เพิ่มสินค้าอย่างน้อย 1 รายการ' ? invalid : 'บันทึกสูตร'}
      </button>
    </Modal>
  );
}

function HistoryEditor({ h, onSaved, unsaved }) {
  const saved = h.hair_condition || '';
  const [cond, setCond] = useState(saved);
  const [base, setBase] = useState(saved); // โน้ตที่บันทึกแล้วเท่าที่เครื่องนี้รู้ — หน้านี้โหลดซ้ำเอง โน้ตจากอีกเครื่องต้องไม่ทำให้ดูเหมือนเราพิมพ์ค้าง
  // อีกเครื่องเพิ่งบันทึก: ถ้าเราไม่ได้พิมพ์อะไรค้าง แสดงตามนั้น; ถ้าพิมพ์ค้างอยู่ ไม่ทับ แต่บอกไว้
  useEffect(() => { if (cond === base) { setCond(saved); setBase(saved); } }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps
  const other = cond !== base && saved !== base && saved !== cond;
  const [before, setBefore] = useState(null);
  const [after, setAfter] = useState(null);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(null); // { src, label, revoke }
  const closeZoom = () => { if (zoom?.revoke) URL.revokeObjectURL(zoom.src); setZoom(null); };
  const openZoom = (file, url, label) => setZoom(file ? { src: URL.createObjectURL(file), label, revoke: true } : { src: assetUrl(url), label });
  const toast = useToast();
  // เตือนเมื่อเลือกรูป/แก้โน้ตแล้วยังไม่กดบันทึก (กันรูป Before/After หาย)
  const dirty = Boolean(before || after) || cond !== base;
  useUnsavedGuard(dirty, 'รูปหรือโน้ตที่ยังไม่ได้กด "บันทึกประวัติ" จะหาย');
  const save = async () => {
    setBusy(true);
    const form = new FormData();
    form.append('hair_condition', cond);
    if (before) form.append('before', before);
    if (after) form.append('after', after);
    try { await api(`/customers/history/${h.history_id}`, { method: 'PUT', form }); toast('บันทึกประวัติแล้ว'); setBase(cond); setBefore(null); setAfter(null); onSaved(); return true; } catch (e) { toast(e.message, 'error'); return false; } finally { setBusy(false); }
  };
  useEffect(() => {
    if (!dirty) return undefined;
    unsaved.set(h.history_id, save);
    return () => { unsaved.delete(h.history_id); };
  });
  return (
    <div className="rounded-lg border border-stone-200 p-3">
      {/* สูตรอ่านอย่างเดียว: เปลี่ยนผ่าน "แก้ไขสูตร" เท่านั้น เพื่อให้ตรงกับสต๊อกที่ตัดจริง */}
      <div className="text-sm">
        <div className="font-medium text-stone-700">สูตรที่ใช้</div>
        <div className="mt-0.5 text-stone-800">{h.formula_notes || '—'}</div>
        <div className="mt-0.5 text-xs text-stone-600">เปลี่ยนสูตรได้ที่ปุ่ม "แก้ไขสูตร"</div>
      </div>
      <div className="mt-2"><Field label="สภาพเส้นผม / โน้ตการทำ" hint="ลูกค้าเห็นข้อความนี้ในหน้าประวัติทำผม"><textarea className="input" rows={2} placeholder="เช่น ผมแห้ง ปลายแตก / ทิ้งไว้ 30 นาที อบไฟ 15 นาที" value={cond} onChange={(e) => setCond(e.target.value)} /></Field>
        {other && <p role="note" className="mt-1 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">อีกเครื่องเพิ่งบันทึกโน้ตนี้เป็น “{saved || '(ว่าง)'}” — ถ้ากดบันทึก ข้อความของคุณจะแทนที่ <button type="button" className="btn-link underline" onClick={() => { setCond(saved); setBase(saved); }}>ใช้ข้อความนั้น</button></p>}</div>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {[['Before', 'รูปก่อนทำ', h.before_photo_url, setBefore, before], ['After', 'รูปหลังทำ', h.after_photo_url, setAfter, after]].map(([label, th, url, set, file]) => (
          <div key={label}>
          <label className="block cursor-pointer rounded-lg border border-dashed border-field p-2 text-center text-xs text-stone-600 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-600">
            {file ? <img alt={`${th} (ยังไม่บันทึก)`} loading="lazy" width={112} height={112} className="mx-auto h-28 object-cover" src={URL.createObjectURL(file)} /> : url ? <img alt={th} loading="lazy" width={112} height={112} className="mx-auto h-28 object-cover" src={assetUrl(url)} /> : <div className="py-8">📷 รูป {label}</div>}
            <div>{file || url ? `เปลี่ยน${th}` : `เพิ่ม${th}`}</div>
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => set(e.target.files[0])} />
          </label>
          {(file || url) && <button type="button" className="btn-link mt-1 text-xs underline" aria-label={`ดู${th}ขนาดใหญ่`} onClick={() => openZoom(file, url, th)}>🔍 ดูรูปใหญ่</button>}
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button className={dirty ? 'btn-primary' : 'btn-secondary'} disabled={busy || !dirty} onClick={save}>{busy ? 'กำลังบันทึก…' : dirty ? 'บันทึกประวัติ' : 'บันทึกแล้ว'}</button>
        {dirty && !busy && <span className="text-sm font-medium text-amber-700" role="status">● มีรูป/โน้ตที่ยังไม่บันทึก</span>}
      </div>
      <PhotoModal src={zoom?.src} label={zoom?.label} onClose={closeZoom} />
    </div>
  );
}

/** FR-16/17/18: สรุปยอด หัก Voucher/โปรโมชัน เลือกช่องทางชำระ และยืนยันรับเงิน */
function Checkout({ open, session, onClose, onStale }) {
  const vouchers = useApi(open ? `/customers/${session.customer_id}/vouchers` : null);
  const promos = useApi(open ? '/promotions?active=1' : null);
  const [voucherId, setVoucherId] = useState('');
  // บิลแก้ไข: เริ่มจากโปรโมชันและวิธีจ่ายของบิลเดิม (เดิมหายเงียบ ๆ เสี่ยงเก็บเงินเกิน)
  const before = session.corrects;
  const [promoId, setPromoId] = useState(before?.promo_id ? String(before.promo_id) : '');
  const [method, setMethod] = useState(['CASH', 'TRANSFER', 'PROMPTPAY'].includes(before?.payment_method) ? before.payment_method : 'CASH');
  const promoGone = Boolean(before?.promo_id && promos.data && !promos.data.some((p) => p.promo_id === before.promo_id));
  useEffect(() => { if (promoGone) setPromoId((cur) => (cur === String(before.promo_id) ? '' : cur)); }, [promoGone]); // eslint-disable-line react-hooks/exhaustive-deps
  const promoWarning = birthdayPromoWarning(promos.data?.find((p) => String(p.promo_id) === promoId)?.promo_name, session);
  const [split, setSplit] = useState({ first: 'CASH', second: 'PROMPTPAY', amount: '' });
  const [received, setReceived] = useState('');
  const [splitQr, setSplitQr] = useState(null); // { amount, promptpay } QR ของส่วนพร้อมเพย์ตอนแบ่งจ่าย
  const [quote, setQuote] = useState(null);
  const [err, setErr] = useState(null);
  const [changed, setChanged] = useState(null); // บิลเพิ่งเปลี่ยนจากอีกเครื่อง: บอกค้างไว้จนกดรับเงินใหม่ (ยอดคำนวณใหม่แล้วข้อความต้องไม่หาย)
  const [again, setAgain] = useState(0);
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  // ทุกครั้งที่เปลี่ยน Voucher/โปรฯ: ล้างยอดเก่าก่อน (ปุ่มรับเงินกดไม่ได้จนกว่ายอดใหม่มา) และไม่เอาผลของคำขอเก่ามาทับ
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setErr(null);
    setQuote(null);
    api(`/sessions/${session.session_id}/quote`, { method: 'POST', body: { customer_voucher_id: voucherId ? Number(voucherId) : null, promo_id: promoId ? Number(promoId) : null } })
      .then((q) => { if (alive) setQuote(q); })
      .catch((e) => { if (alive) { setErr(e); setQuote(null); } });
    return () => { alive = false; };
  }, [open, voucherId, promoId, session.session_id, session.total_amount, again]);

  const parts = method === 'SPLIT' && quote ? splitPayments(quote.net, split) : null;
  const splitPp = parts?.payments?.find((p) => p.method === 'PROMPTPAY')?.amount ?? null;
  // แบ่งจ่าย: QR ต้องเป็นยอดส่วนพร้อมเพย์ ไม่ใช่ทั้งบิล (รอพิมพ์เสร็จก่อนค่อยขอ)
  useEffect(() => {
    if (!open || !splitPp) return undefined;
    let alive = true;
    const t = setTimeout(() => api(`/sessions/${session.session_id}/quote`, { method: 'POST', body: { customer_voucher_id: voucherId ? Number(voucherId) : null, promo_id: promoId ? Number(promoId) : null, promptpay_amount: splitPp } })
      .then((q) => { if (alive) setSplitQr({ amount: splitPp, promptpay: q.promptpay }); }).catch((e) => { if (alive) setErr(e); }), 300);
    return () => { alive = false; clearTimeout(t); };
  }, [open, splitPp, voucherId, promoId, session.session_id]);
  const cashDue = !quote ? 0 : parts ? parts.payments?.find((p) => p.method === 'CASH')?.amount || 0 : method === 'CASH' ? quote.net : 0;
  const cash = cashStatus(cashDue, received);
  const payBlocked = !quote || quote.net === 0 ? null : parts?.error || (cashDue > 0 && cash.short ? `รับเงินสดมาไม่พอ ขาดอีก ${baht(cash.short)}` : null);
  const ppAmount = method === 'PROMPTPAY' ? quote?.net : splitPp;
  const pp = method === 'PROMPTPAY' ? quote?.promptpay : splitQr?.amount === splitPp ? splitQr?.promptpay : null;

  // เลือกแพ็กเกจที่ใช้กับบิลนี้ได้อัตโนมัติ (บริการของแพ็กเกจอยู่ในบิล) — แต่ถ้าพนักงานเลือกเองแล้ว (รวม "ไม่ใช้") ไม่เลือกทับตอนเปิดกล่องใหม่
  const touched = useRef(false);
  useEffect(() => {
    const id = autoVoucher(vouchers.data, session.lines, { current: voucherId, touched: touched.current });
    if (id != null) setVoucherId(String(id));
  }, [vouchers.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const pay = async () => {
    setBusy(true); setErr(null); setChanged(null);
    try {
      const r = await api(`/sessions/${session.session_id}/checkout`, { method: 'POST', body: { customer_voucher_id: voucherId ? Number(voucherId) : null, promo_id: promoId ? Number(promoId) : null, expected_net: quote.net, ...paymentBody(quote.net, { method, split, received }) } });
      nav(`/receipt/${r.order_id}`);
    } catch (e) {
      if (e.code === 'BILL_CHANGED') { setChanged(e); setReceived(''); setAgain((n) => n + 1); onStale?.(); } else setErr(e);
    } finally { setBusy(false); }
  };

  return (
    <Modal open={open} title="เช็คบิล" onClose={onClose} wide>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <Field label="แพ็กเกจของลูกค้า (บิลละ 1 แพ็กเกจ)">
            <select className="input" value={voucherId} onChange={(e) => { touched.current = true; setVoucherId(e.target.value); }}>
              <option value="">ไม่ใช้</option>
              {vouchers.data?.filter((v) => v.usable).map((v) => (
                <option key={v.customer_voucher_id} value={v.customer_voucher_id}>
                  {v.voucher_name} ({cardSummary(v)})
                </option>
              ))}
            </select>
          </Field>
          <Field label="โปรโมชัน">
            <select className="input" value={promoId} onChange={(e) => setPromoId(e.target.value)}>
              <option value="">ไม่ใช้</option>
              {promos.data?.map((p) => <option key={p.promo_id} value={p.promo_id}>{p.promo_name}</option>)}
            </select>
          </Field>
          {promoWarning && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900" role="note">{promoWarning}</p>}
          {promoGone && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900" role="note">บิลเดิมใช้โปรโมชัน “{before.promo_name}” ซึ่งตอนนี้ใช้ไม่ได้แล้ว — ตรวจยอดก่อนรับเงิน</p>}
          {quote && (
            <dl className="space-y-1 rounded-lg bg-stone-50 p-3 text-sm">
              <div className="flex justify-between"><dt>ราคารวม</dt><dd>{baht(quote.total)}</dd></div>
              {quote.promo_discount > 0 && <div className="flex justify-between text-emerald-700"><dt>โปรโมชัน</dt><dd>−{baht(quote.promo_discount)}</dd></div>}
              {quote.voucher_amount > 0 && <div className="flex justify-between text-emerald-700"><dt>แพ็กเกจ (ใช้ 1 ครั้ง)</dt><dd>−{baht(quote.voucher_amount)}</dd></div>}
              <div className="flex justify-between border-t border-stone-200 pt-1 text-lg font-bold"><dt>ยอดชำระ</dt><dd>{baht(quote.net)}</dd></div>
            </dl>
          )}
        </div>
        <div className="space-y-3">
          {quote?.net > 0 && (
            <>
              <div className="grid grid-cols-2 gap-2">
                {['CASH', 'TRANSFER', 'PROMPTPAY', 'SPLIT'].map((m) => (
                  <button key={m} type="button" aria-pressed={method === m} onClick={() => setMethod(m)} className={`rounded-lg border-2 p-2 text-sm ${method === m ? 'border-brand-600 bg-brand-50 font-semibold' : 'border-stone-200'}`}>{PAYMENT_LABEL[m]}</button>
                ))}
              </div>
              {method === 'SPLIT' && (
                <div className="space-y-2 rounded-lg border border-stone-200 p-3 text-sm">
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="จ่ายส่วนแรกด้วย"><select className="input" value={split.first} onChange={(e) => setSplit({ ...split, first: e.target.value })}>{['CASH', 'TRANSFER', 'PROMPTPAY'].map((m) => <option key={m} value={m}>{PAYMENT_LABEL[m]}</option>)}</select></Field>
                    <Field label="ยอดส่วนแรก (บาท)"><input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={split.amount} onChange={(e) => setSplit({ ...split, amount: e.target.value })} /></Field>
                    <Field label="ส่วนที่เหลือจ่ายด้วย"><select className="input" value={split.second} onChange={(e) => setSplit({ ...split, second: e.target.value })}>{['CASH', 'TRANSFER', 'PROMPTPAY'].map((m) => <option key={m} value={m}>{PAYMENT_LABEL[m]}</option>)}</select></Field>
                    <div><span className="label">ส่วนที่เหลือ</span><div className="py-2 text-lg font-semibold" data-testid="split-rest">{parts?.payments ? baht(parts.payments[1].amount) : '—'}</div></div>
                  </div>
                </div>
              )}
              {pp && (
                <div className="text-center">
                  <img alt="PromptPay QR" src={pp.dataUrl} className="mx-auto w-56" />
                  <div className="text-sm text-stone-500">สแกนจ่าย {baht(ppAmount)} · PromptPay {pp.promptpayId}</div>
                </div>
              )}
              {cashDue > 0 && (
                <div className="grid grid-cols-2 items-end gap-2">
                  <Field label="รับเงินสดมา (ไม่ใส่ก็ได้)"><input className="input" type="number" inputMode="decimal" min="0" step="0.01" placeholder={String(cashDue)} value={received} onChange={(e) => setReceived(e.target.value)} /></Field>
                  <div className="rounded-lg bg-stone-50 p-2 text-sm">เงินทอน <b className="text-lg" data-testid="change">{cash.change != null ? baht(cash.change) : '—'}</b></div>
                </div>
              )}
            </>
          )}
          <ErrorText error={changed} />
          <ErrorText error={err} />
          <button className="btn-primary btn-lg w-full" disabled={!quote || busy || Boolean(payBlocked)} onClick={pay}>
            {busy ? 'กำลังบันทึก…' : !quote ? (err ? 'คำนวณยอดไม่สำเร็จ' : 'กำลังคำนวณยอด…') : quote.net === 0 ? 'ยืนยัน (ชำระด้วยแพ็กเกจ)' : `ยืนยันรับเงิน ${baht(quote.net)}`}
          </button>
          <WhyDisabled reason={payBlocked} />
          <p className="text-xs text-stone-600">เมื่อยืนยัน ระบบจะออกใบเสร็จ ปิด Session และเปลี่ยนโต๊ะเป็นว่าง ชื่อผู้ยืนยันรับเงินจะถูกบันทึกไว้</p>
        </div>
      </div>
    </Modal>
  );
}
