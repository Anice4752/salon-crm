import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, isSessionExpired } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { date, qty } from '../../lib/format.js';
import { beep, unlockSound } from '../../lib/beep.js';
import { addOne, codeProblem, counted, findByCode, newReceiptId, review, setQty, setUnit, toItems } from '../../lib/receive.js';
import { barcodeAdvice } from '../../lib/barcode.js';
import BarcodeScanner from '../../components/BarcodeScanner.jsx';
import { Empty, ErrorText, Modal, PageHeader, Spinner, useDialog, useToast, WhyDisabled } from '../../components/ui.jsx';

const nameHas = (p, q) => p.product_name.toLowerCase().includes(q.trim().toLowerCase());
const left = (l) => Math.max(0, l.ordered - l.received);

/** รายการที่นับค้างไว้ เก็บในเครื่องแยกตามคน: จอล็อก รีเฟรช หรือเผลอออกจากหน้า ไม่ต้องนับใหม่ */
function useSavedCount(userId) {
  const key = `salon-crm-receive-${userId}`;
  const [draft, setDraft] = useState(() => { try { const d = JSON.parse(localStorage.getItem(key)); return d?.receipt_id && Array.isArray(d.counts) ? d : null; } catch { return null; } });
  useEffect(() => {
    try { if (draft) localStorage.setItem(key, JSON.stringify(draft)); else localStorage.removeItem(key); } catch { /* เครื่องเก็บไม่ได้ก็ยังนับได้ */ }
  }, [key, draft]);
  return [draft, setDraft];
}

export default function Receive() {
  const { user } = useAuth();
  const orders = useApi('/receiving/orders', { intervalMs: 30000 });
  const products = useApi('/products');
  const [draft, setDraft] = useSavedCount(user?.sub);
  const [result, setResult] = useState(null);
  const [params, setParams] = useSearchParams();
  const [note, setNote] = useState(null);

  const start = (order) => { unlockSound(); setResult(null); setNote(null); setDraft({ receipt_id: newReceiptId(), order, counts: [] }); };
  const finish = (r, partly) => { setResult({ ...r, partly }); setDraft(null); orders.reload(); products.reload(); };

  // มาจากปุ่ม "สแกนรับของ" ในหน้าใบสั่งซื้อ (?po=): เข้าใบนั้นเลย แต่ไม่ทับของที่นับค้างไว้ของใบอื่น
  const wanted = params.get('po');
  useEffect(() => {
    if (!wanted || !orders.data) return;
    const order = orders.data.find((o) => String(o.po_id) === wanted);
    const counting = draft?.counts.length > 0;
    if (counting && String(draft.order?.po_id) !== wanted) setNote(`ยังมี${draft.order ? `ใบ ${draft.order.po_number}` : 'ของไม่มีใบสั่ง'} ที่นับค้างอยู่ รับเข้าหรือทิ้งรายการนี้ก่อน แล้วค่อยรับใบใหม่`);
    else if (!counting) {
      setResult(null);
      setDraft(order ? { receipt_id: newReceiptId(), order, counts: [] } : null);
      setNote(order ? null : 'ใบสั่งซื้อนี้ไม่ได้รอรับของแล้ว อาจรับครบหรือยกเลิกไป');
    }
    setParams({}, { replace: true });
  }, [wanted, orders.data]);

  const banner = note && <p role="alert" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{note}</p>;
  if (result) return <Done result={result} onNext={() => setResult(null)} />;
  if (!orders.data || !products.data) return <><PageHeader title="รับของเข้าร้าน" /><Spinner error={orders.error || products.error} onRetry={() => { orders.reload(); products.reload(); }} /></>;
  if (!draft) return <>{banner}<PickOrder orders={orders.data} onPick={start} /></>;
  return <>{banner}<Count key={draft.receipt_id} draft={draft} setDraft={(d) => { setNote(null); setDraft(d); }} products={products} orders={orders.data} onDone={finish} /></>;
}

function PickOrder({ orders, onPick }) {
  return (
    <>
      <PageHeader title="รับของเข้าร้าน" subtitle="ของมาถึงแล้ว เลือกใบสั่งซื้อที่ตรงกับของที่มา" actions={<Link className="btn-secondary" to="/stock-qr">พิมพ์ QR สินค้า</Link>} />
      <div className="mx-auto max-w-2xl space-y-3">
        {orders.length === 0 && <div className="card"><Empty>ไม่มีใบสั่งซื้อที่รอรับของ</Empty></div>}
        {orders.map((o) => {
          const wait = o.items.filter((l) => left(l) > 0);
          return (
            <button key={o.po_id} type="button" className="card block w-full text-left transition hover:bg-brand-50" onClick={() => onPick(o)}>
              <span className="flex flex-wrap items-center justify-between gap-2">
                <b>{o.supplier_name || 'ไม่ระบุซัพพลายเออร์'}</b>
                {o.status === 'PARTIAL' && <span className="badge bg-amber-100 text-amber-800">รับมาบางส่วน</span>}
              </span>
              <span className="block text-xs text-stone-600">{o.po_number} · สั่งเมื่อ {date(o.ordered_date)}</span>
              <span className="mt-1 block text-sm text-stone-700">รอรับ {wait.length} รายการ: {wait.slice(0, 3).map((l) => l.product_name).join(', ')}{wait.length > 3 ? ' …' : ''}</span>
            </button>
          );
        })}
        <button type="button" className="btn-secondary btn-lg w-full" onClick={() => onPick(null)}>รับของไม่มีใบสั่ง</button>
      </div>
    </>
  );
}

function Count({ draft, setDraft, products, orders, onDone }) {
  const list = products.data;
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState(null);
  const [unknown, setUnknown] = useState(null);
  const [last, setLast] = useState(null);
  const { confirm } = useDialog();
  const { counts } = draft;
  // ใช้ข้อมูลล่าสุดของใบ (คนอื่นอาจรับไปบางส่วนแล้ว); ถ้าใบหายจากรายการรอรับ ใช้ที่จำไว้ตอนเลือก แล้วให้เซิร์ฟเวอร์ตัดสิน
  const live = draft.order && orders.find((o) => o.po_id === draft.order.po_id);
  const order = live || draft.order;
  const setCounts = (fn) => setDraft((d) => d && { ...d, counts: fn(d.counts) });

  const add = (p) => { setCounts((c) => addOne(c, p)); setLast({ id: p.product_id, at: Date.now() }); setNotice({ ok: true, id: p.product_id }); beep(); };
  const onCode = (code) => {
    const p = findByCode(list, code);
    if (p) { add(p); return; }
    beep(false);
    const problem = codeProblem(code);
    if (problem) setNotice({ text: problem }); else { setNotice(null); setUnknown(code.trim()); }
  };
  const discard = async () => {
    if (counts.length && !(await confirm({ title: 'ทิ้งรายการที่นับ?', message: 'ของที่นับไว้ยังไม่ได้เข้าสต๊อก ถ้าทิ้งต้องนับใหม่', okText: 'ทิ้งรายการ', cancelText: 'นับต่อ', danger: true }))) return;
    setDraft(null);
  };
  const title = order ? `รับของ: ${order.supplier_name || order.po_number}` : 'รับของไม่มีใบสั่ง';

  if (checking) return <Check {...{ draft, order, list, title, onDone }} onBack={() => setChecking(false)} />;
  const items = toItems(counts, list);
  const total = (id) => items.find((i) => i.product_id === id)?.quantity || 0;
  const noticeOf = list.find((p) => p.product_id === notice?.id);
  const text = notice?.ok ? `+1 ${noticeOf?.product_name} · นับแล้ว ${counted(noticeOf, total(notice.id))}` : notice?.text;
  return (
    <>
      <PageHeader title={title} subtitle={order ? `${order.po_number} · สแกน 1 ครั้ง = 1 ชิ้นหรือ 1 ขวด` : 'สแกน 1 ครั้ง = 1 ชิ้นหรือ 1 ขวด'} actions={<button type="button" className="btn-secondary" onClick={discard}>{counts.length ? 'ทิ้งรายการที่นับ' : 'กลับไปเลือกใบ'}</button>} />
      {draft.order && !live && (
        <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">ใบ {draft.order.po_number} ไม่อยู่ในรายการรอรับแล้ว อาจมีคนรับครบหรือยกเลิกไป <button type="button" className="btn-link underline" onClick={() => setDraft({ ...draft, order: null })}>รับเป็นของไม่มีใบสั่ง</button></div>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <BarcodeScanner onCode={onCode} paused={Boolean(unknown)} />
          <CodeBox products={list} onAdd={add} onCode={onCode} onMiss={(q) => { beep(false); setNotice({ text: `ไม่พบสินค้า “${q}”` }); }} />
          {notice && <p key={(notice.text || '') + (last?.at || '')} role={notice.ok ? 'status' : 'alert'} className={`rounded-lg p-3 text-sm font-medium ${notice.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>{text}</p>}
          {order && <Waiting order={order} counts={counts} products={list} />}
        </div>
        <section aria-label="ของที่นับแล้ว" className="card self-start">
          <h2 className="mb-2 font-semibold">ของที่นับแล้ว ({counts.length} รายการ)</h2>
          {counts.length === 0 && <Empty>ยังไม่ได้นับ — สแกนหรือพิมพ์ชื่อสินค้า</Empty>}
          <ul className="divide-y divide-stone-100">
            {counts.map((c) => <Row key={c.product_id} count={c} product={list.find((p) => p.product_id === c.product_id)} flash={last?.id === c.product_id ? last.at : 0} setCounts={setCounts} />)}
          </ul>
          <div className="mt-4">
            <button type="button" className="btn-primary btn-lg w-full" disabled={!items.length} onClick={() => { setNotice(null); setChecking(true); }}>ตรวจก่อนรับเข้า</button>
            <WhyDisabled reason={!items.length && counts.length ? 'ใส่จำนวนอย่างน้อย 1 รายการ' : null} />
          </div>
        </section>
      </div>
      {unknown && <BindCode code={unknown} products={list} order={order} onClose={() => setUnknown(null)} onBound={(p) => { setUnknown(null); products.reload(); add(p); }} />}
    </>
  );
}

/** ช่องเดียวใช้ได้ทั้งพิมพ์ชื่อ พิมพ์เลข และเครื่องยิงบาร์โค้ด USB/Bluetooth (พิมพ์เลขแล้วกด Enter ให้เอง) */
function CodeBox({ products, onAdd, onCode, onMiss }) {
  const [q, setQ] = useState('');
  const input = useRef(null);
  // คอมที่ต่อเครื่องยิงพร้อมยิงได้เลย; มือถือไม่โฟกัสให้ ไม่งั้นแป้นพิมพ์เด้งมาบัง
  useEffect(() => { if (window.matchMedia?.('(pointer: fine)').matches) input.current?.focus(); }, []);
  const hits = q.trim().length >= 2 ? products.filter((p) => nameHas(p, q)).slice(0, 8) : [];
  const pick = (p) => { setQ(''); onAdd(p); };
  const submit = (e) => {
    e.preventDefault(); unlockSound();
    const text = q.trim();
    if (!text) return;
    if (!findByCode(products, text) && hits.length === 1) { pick(hits[0]); return; }
    if (!findByCode(products, text) && hits.length > 1) return; // ให้เลือกจากรายชื่อ
    setQ('');
    if (findByCode(products, text) || /^MY88-|:\/\/|^www\./i.test(text) || (/\d/.test(text) && /^[\x21-\x7e]{6,}$/.test(text))) onCode(text); else onMiss(text);
  };
  return (
    <form onSubmit={submit}>
      <label className="label" htmlFor="receive-code">พิมพ์ชื่อ หรือเลขบาร์โค้ด (ใช้เครื่องยิงได้)</label>
      <div className="flex gap-2">
        <input id="receive-code" ref={input} className="input" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="done" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className="btn-secondary shrink-0">เพิ่ม</button>
      </div>
      {hits.length > 0 && (
        <div role="listbox" aria-label="สินค้าที่ตรงกับคำค้น" className="mt-1 overflow-hidden rounded-xl border border-line bg-white">
          {hits.map((p) => <button key={p.product_id} type="button" role="option" aria-selected="false" className="block min-h-11 w-full px-3.5 py-2 text-left text-sm hover:bg-brand-50" onClick={() => pick(p)}>{p.product_name}</button>)}
        </div>
      )}
    </form>
  );
}

function Row({ count, product, flash, setCounts }) {
  const id = count.product_id;
  const name = product?.product_name || `สินค้า #${id}`;
  const n = Number(count.qty) || 0;
  const pack = Number(product?.pack_size) > 1;
  return (
    <li className="py-3">
      <div key={flash} className={`-mx-2 rounded-lg px-2 ${flash ? 'receive-flash' : ''}`}>
        <div className="flex items-start justify-between gap-2"><span className="font-medium">{name}</span>
          <button type="button" className="btn-link-danger shrink-0" aria-label={`ลบ ${name}`} onClick={() => setCounts((c) => c.filter((x) => x.product_id !== id))}>ลบ</button></div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-secondary h-11 w-11 px-0 text-lg" aria-label={`ลด ${name}`} disabled={n <= 0} onClick={() => setCounts((c) => setQty(c, id, Math.max(0, n - 1)))}>−</button>
          <input className="input h-11 w-20 text-center text-base" type="number" inputMode="decimal" min={0} step="any" aria-label={`จำนวน ${name}`} value={count.qty} onChange={(e) => setCounts((c) => setQty(c, id, e.target.value))} />
          <button type="button" className="btn-secondary h-11 w-11 px-0 text-lg" aria-label={`เพิ่ม ${name}`} onClick={() => setCounts((c) => setQty(c, id, n + 1))}>+</button>
          {pack
            ? <select className="input h-11 w-auto" aria-label={`หน่วย ${name}`} value={count.unit} onChange={(e) => setCounts((c) => setUnit(c, id, e.target.value))}><option value="PACK">{product.pack_unit || 'แพ็ก'} ({product.pack_size} {product.unit})</option><option value="BASE">{product.unit}</option></select>
            : <span className="text-sm text-stone-600">{product?.unit}</span>}
          {pack && count.unit === 'PACK' && <span className="text-sm text-stone-600">= {qty(n * product.pack_size, product.unit)}</span>}
        </div>
      </div>
    </li>
  );
}

/** ของที่สั่งไว้ นับไปถึงไหนแล้ว */
function Waiting({ order, counts, products }) {
  const items = toItems(counts, products);
  return (
    <section aria-label="ของที่รออยู่ในใบนี้" className="card">
      <h2 className="mb-2 font-semibold">ของที่รออยู่ในใบนี้</h2>
      <ul className="space-y-1.5 text-sm">
        {order.items.filter((l) => left(l) > 0).map((l) => {
          const n = items.find((i) => i.product_id === l.product_id)?.quantity || 0;
          const p = products.find((x) => x.product_id === l.product_id);
          return <li key={l.product_id} className="flex justify-between gap-3"><span>{n >= left(l) && <span className="text-emerald-700" aria-hidden="true">✓ </span>}{l.product_name}</span><span className="shrink-0 text-stone-600">{counted(p, n, l.unit)} จาก {counted(p, left(l), l.unit)}</span></li>;
        })}
      </ul>
    </section>
  );
}

function BindCode({ code, products, order, onClose, onBound }) {
  const { can } = useAuth();
  const { confirm } = useDialog();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const advice = barcodeAdvice(code, products);
  const inOrder = new Set(order?.items.filter((l) => left(l) > 0).map((l) => l.product_id));
  // ยังไม่พิมพ์: เสนอของในใบสั่งซื้อที่ยังไม่มีบาร์โค้ดก่อน (มักเป็นตัวที่ถืออยู่)
  const hits = (q.trim() ? products.filter((p) => nameHas(p, q)) : products.filter((p) => !p.barcode).sort((a, b) => inOrder.has(b.product_id) - inOrder.has(a.product_id))).slice(0, 8);
  const bind = async (p) => {
    setErr(null);
    if (p.barcode && !(await confirm({ title: 'เปลี่ยนบาร์โค้ดของสินค้านี้?', message: `${p.product_name} ใช้เลข ${p.barcode} อยู่ จะเปลี่ยนเป็น ${code}`, okText: 'เปลี่ยนบาร์โค้ด' }))) return;
    try {
      const saved = await api('/receiving/barcode', { method: 'POST', body: { product_id: p.product_id, barcode: code, replace: Boolean(p.barcode) } });
      toast(`จำแล้วว่าเลขนี้คือ ${p.product_name}`); onBound({ ...p, barcode: saved.barcode });
    } catch (e) { setErr(e); }
  };
  return (
    <Modal open title="ยังไม่รู้จักเลขนี้" onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm">เลข <b className="break-all">{code}</b> คือสินค้าตัวไหน? เลือกครั้งเดียว ครั้งต่อไประบบจำได้</p>
        {advice.level === 'warn' && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">⚠️ {advice.text} ถ้าพิมพ์เลขเอง ให้ดูเลขบนกล่องอีกครั้งก่อนเลือก</p>}
        <div><label className="label" htmlFor="bind-search">ค้นหาสินค้า</label><input id="bind-search" className="input" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="space-y-1.5">
          {hits.map((p) => (
            <button key={p.product_id} type="button" disabled={busy || (Boolean(p.barcode) && !can('admin'))} onClick={() => run(() => bind(p))}
              className="block min-h-11 w-full rounded-xl border border-line px-3.5 py-2 text-left text-sm hover:bg-brand-50 disabled:cursor-not-allowed disabled:bg-stone-50 disabled:text-stone-600">
              {p.product_name}{p.barcode && <span className="block text-xs">มีบาร์โค้ด {p.barcode} อยู่แล้ว{can('admin') ? '' : ' ให้ผู้ดูแลระบบเป็นคนเปลี่ยน'}</span>}
            </button>
          ))}
          {hits.length === 0 && <Empty>{q.trim() ? `ไม่พบสินค้า “${q.trim()}”` : 'พิมพ์ชื่อสินค้าเพื่อค้นหา'}</Empty>}
        </div>
        <ErrorText error={err} />
        <button type="button" className="btn-secondary w-full" onClick={onClose}>ข้ามเลขนี้</button>
      </div>
    </Modal>
  );
}

const GROUPS = [
  ['over', 'เกินที่สั่ง', 'border-amber-300 bg-amber-50'], ['extra', 'ไม่อยู่ในใบสั่ง', 'border-amber-300 bg-amber-50'],
  ['short', 'ยังขาด', 'border-sky-200 bg-sky-50'], ['full', 'ครบตามสั่ง', 'border-emerald-200 bg-emerald-50'],
];

function Check({ draft, order, list, title, onDone, onBack }) {
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, run] = useBusy();
  const r = review(order, draft.counts, list);
  const show = (l, n) => counted(list.find((p) => p.product_id === l.product_id), n, l.unit);
  const odd = r.over.length + r.extra.length > 0;
  const save = async () => {
    setErr(null);
    try {
      onDone(await api('/receiving', { method: 'POST', body: { receipt_id: draft.receipt_id, po_id: order?.po_id ?? null, items: toItems(draft.counts, list) } }));
    } catch (e) { if (!isSessionExpired()) setErr(e); }
  };
  return (
    <>
      <PageHeader title="ตรวจก่อนรับเข้าสต๊อก" subtitle={order ? `${title} · ${order.po_number}` : title} />
      <div className="mx-auto max-w-2xl space-y-3">
        {GROUPS.filter(([k]) => r[k].length).map(([k, label, tone]) => {
          const text = order ? label : 'ของที่จะรับเข้า';
          return (
            <section key={k} aria-label={text} className={`rounded-2xl border p-4 ${tone}`}>
              <h2 className="mb-1.5 font-semibold">{text} ({r[k].length})</h2>
              <ul className="space-y-1 text-sm">{r[k].map((l) => (
                <li key={l.product_id} className="flex justify-between gap-3"><span>{l.product_name}</span><span className="shrink-0 font-medium">{show(l, l.counted)}{['short', 'over'].includes(k) && ` จาก ${show(l, l.expected)}`}</span></li>
              ))}</ul>
              {k === 'short' && <p className="mt-2 text-xs text-stone-700">ของที่ขาดจะรออยู่ในใบเดิม มาเมื่อไรค่อยรับเพิ่มได้</p>}
            </section>
          );
        })}
        {odd && <label className="flex min-h-11 items-center gap-3 rounded-xl border border-line bg-white p-3 text-sm"><input type="checkbox" className="h-5 w-5 shrink-0" checked={ok} onChange={(e) => setOk(e.target.checked)} /> ตรวจแล้ว รับของที่เกินหรือไม่อยู่ในใบเข้าสต๊อกด้วย</label>}
        <ErrorText error={err} />
        {err?.code === 'RECEIPT_USED' && err.details && <button type="button" className="btn-secondary w-full" onClick={() => onDone(err.details, true)}>ดูของที่รับเข้าไปแล้ว</button>}
        <button type="button" className="btn-primary btn-lg w-full" disabled={busy || (odd && !ok)} onClick={() => run(save)}>{busy ? 'กำลังบันทึก…' : 'ยืนยันรับเข้าสต๊อก'}</button>
        <WhyDisabled reason={odd && !ok ? 'ติ๊กช่อง “ตรวจแล้ว” ก่อน' : null} />
        <button type="button" className="btn-secondary w-full" disabled={busy} onClick={onBack}>กลับไปนับต่อ</button>
      </div>
    </>
  );
}

function Done({ result, onNext }) {
  return (
    <>
      <PageHeader title="รับของเข้าสต๊อกแล้ว" subtitle={result.po_number ? `${result.po_number} · ${result.po_status === 'RECEIVED' ? 'ของครบตามใบแล้ว' : 'ยังมีของที่รออยู่ในใบนี้'}` : 'ไม่มีใบสั่งซื้อ'} />
      <div className="mx-auto max-w-2xl space-y-3">
        {result.partly && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">นี่คือชุดที่รับเข้าไปก่อนหน้านี้ ของที่นับเพิ่มหลังจากนั้นยังไม่เข้าสต๊อก ให้นับใหม่เฉพาะส่วนที่ขาด</p>}
        <ul className="card divide-y divide-stone-100">
          {result.items.map((i) => <li key={i.product_id} className="flex flex-wrap justify-between gap-x-3 py-2.5 text-sm"><span className="font-medium">{i.product_name}</span><span><span className="text-emerald-700">+{qty(i.quantity, i.unit)}</span> · {qty(i.before)} → <b>{qty(i.after, i.unit)}</b></span></li>)}
        </ul>
        <button type="button" className="btn-primary btn-lg w-full" onClick={onNext}>รับของชุดต่อไป</button>
        <Link className="btn-secondary w-full" to="/stock">ดูสต๊อกทั้งหมด</Link>
      </div>
    </>
  );
}
