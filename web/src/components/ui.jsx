import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { netStatus } from '../lib/api.js';
import { useLeaveGuard } from '../lib/hooks.js';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const openDialogs = []; // กล่องที่ซ้อนกัน: เฉพาะกล่องบนสุดรับคีย์

/** กด Esc ปิด, ล็อก Tab ให้วนอยู่ในกล่อง, คืนโฟกัสเดิมเมื่อปิด */
export function useDialogFocus(open, onClose, ref) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    const token = {};
    openDialogs.push(token);
    const prev = document.activeElement;
    const box = ref.current;
    if (box && !box.contains(document.activeElement)) (box.querySelector('[autofocus]') || box.querySelector(FOCUSABLE) || box).focus();
    const onKey = (e) => {
      if (openDialogs[openDialogs.length - 1] !== token) return;
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current?.(); return; }
      if (e.key !== 'Tab' || !box) return;
      const els = [...box.querySelectorAll(FOCUSABLE)];
      if (!els.length) return;
      const first = els[0]; const last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      openDialogs.splice(openDialogs.indexOf(token), 1);
      if (prev && prev.focus && document.contains(prev)) prev.focus();
    };
  }, [open, ref]);
}

/**
 * พื้นที่ที่มองเห็นจริงบนมือถือ (หักแป้นพิมพ์และแถบเครื่องมือของเบราว์เซอร์) — iPhone ไม่ย่อหน้าเว็บเมื่อแป้นพิมพ์ขึ้น
 * กล่องที่ชิดขอบล่างจึงไปอยู่ใต้แป้นพิมพ์ ผลค้นหาและปุ่มถูกบังจนกดไม่ได้ ใช้ขนาดนี้วางกล่องให้อยู่เหนือแป้นพิมพ์เสมอ
 */
function useVisibleViewport(active) {
  const [box, setBox] = useState(null);
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!active || !vv) return undefined;
    const update = () => setBox({ top: vv.offsetTop, height: vv.height });
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => { vv.removeEventListener('resize', update); vv.removeEventListener('scroll', update); };
  }, [active]);
  return active ? box : null;
}

/**
 * กล่อง: ปิดด้วย Esc / ✕ / คลิกพื้นหลัง
 * - คลิกพื้นหลังต้องกดและปล่อยบนพื้นหลังจริง ๆ (ลากคลุมข้อความในช่องแล้วปล่อยเมาส์นอกกล่อง ไม่ปิด)
 * - dirty = มีข้อมูลที่ยังไม่บันทึก → ถามก่อนปิด ไม่ให้ต้องกรอกใหม่ทั้งหมดเพราะกดพลาด
 * - ปุ่ม Back ของเครื่อง = ปิดกล่อง (ถามก่อนเหมือนกัน) ไม่ใช่ออกจากหน้า
 * - required = ปิดเองไม่ได้ ต้องเลือกปุ่มในกล่อง (เช่น ล็อกอินหมดอายุ)
 */
export function Modal({ open, title, onClose, children, wide, dirty = false, required = false }) {
  const ref = useRef(null);
  const titleId = useId();
  const pressedBackdrop = useRef(false);
  const openDialog = useContext(DialogCtx);
  const requestClose = async () => {
    if (required) return;
    if (dirty) {
      const opts = { kind: 'confirm', title: 'ปิดโดยไม่บันทึก?', message: 'ข้อมูลที่กรอกไว้ในกล่องนี้จะหาย', okText: 'ปิดและทิ้งข้อมูล', cancelText: 'กลับไปกรอกต่อ', danger: true };
      const ok = openDialog ? await openDialog(opts) : window.confirm(opts.title);
      if (!ok) return;
    }
    onClose();
  };
  useDialogFocus(open, requestClose, ref);
  useLeaveGuard(open, requestClose, dirty);
  const vv = useVisibleViewport(open);
  if (!open) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-50 flex h-dvh items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      onPointerDown={(e) => { pressedBackdrop.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (e.target === e.currentTarget && pressedBackdrop.current) requestClose(); pressedBackdrop.current = false; }}
      style={vv ? { top: vv.top, height: vv.height } : undefined}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        className={`max-h-[min(92dvh,100%)] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl outline-none sm:rounded-2xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}
        onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          {!required && <button type="button" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100" onClick={requestClose} aria-label="ปิด">✕</button>}
        </div>
        {children}
      </div>
    </div>
  );
}

/** รูปขนาดใหญ่ในกล่อง (ปิดด้วย Esc / ✕ / คลิกพื้นหลัง) — src เป็น null = ปิด */
export function PhotoModal({ src, label, onClose }) {
  return (
    <Modal open={Boolean(src)} title={label} onClose={onClose} wide>
      {src && <img src={src} alt={label} className="mx-auto max-h-[75vh] w-auto max-w-full rounded-lg object-contain" />}
    </Modal>
  );
}

/** รูปย่อ Before/After ที่กดดูขนาดใหญ่ได้ (เป็นปุ่ม จึงกด Tab + Enter ได้) */
export function PhotoThumb({ src, label, className = 'h-28' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={`ดู${label}ขนาดใหญ่`} onClick={() => setOpen(true)}
        className="block cursor-zoom-in overflow-hidden rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500">
        <img src={src} alt={label} loading="lazy" className={`${className} w-auto rounded object-cover transition hover:opacity-90`} />
      </button>
      <PhotoModal src={open ? src : null} label={label} onClose={() => setOpen(false)} />
    </>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[1.9rem] font-semibold leading-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-stone-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export const Field = ({ label, children, hint }) => (
  <label className="block">
    <span className="label">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-stone-600">{hint}</span>}
  </label>
);

/**
 * หัวข้อของกลุ่มที่มีหลายปุ่ม (เช่น ค้นหาลูกค้า) — ห้ามครอบด้วย <label>:
 * Safari บนมือถือส่งการแตะในพื้นที่ label ไปที่ช่องกรอก ทำให้แป้นพิมพ์เด้งขึ้นมาบังผลค้นหา
 */
export function FieldGroup({ label, children }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <span id={id} className="label">{label}</span>
      {children}
    </div>
  );
}

/** บอกว่าทำไมปุ่มยังกดไม่ได้ (ใช้คู่กับ firstMissing) — ปุ่มที่กดแล้วเงียบบนมือถือดูเหมือนเสีย */
export function WhyDisabled({ reason }) {
  if (!reason) return null;
  return <p className="mt-1.5 text-center text-sm text-amber-800" role="status">{reason}</p>;
}

export function ErrorText({ error }) {
  if (!error) return null;
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {error.message}
      {Array.isArray(error.details) && (
        <ul className="mt-1 list-disc pl-5">
          {error.details.map((d, i) => (
            <li key={i}>{d.product_name ? `${d.product_name}: คงเหลือ ${d.current_stock} ${d.unit || ''} ต้องใช้ ${d.quantity_used ?? d.required}` : d.path ? `${d.path}: ${d.message}` : d.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** แสดงระหว่างโหลด; ถ้าโหลดไม่สำเร็จจะบอกเหตุผล พร้อมปุ่มลองใหม่ (และลิงก์ย้อนกลับเมื่อไม่พบข้อมูล) */
export function Spinner({ error, onRetry, backTo, backLabel = '← ย้อนกลับ' }) {
  if (!error) return <div className="py-10 text-center text-stone-600" role="status">กำลังโหลด…</div>;
  const notFound = error.status === 404;
  return (
    <div role="alert" className="card mx-auto my-6 max-w-md text-center">
      <div className="mb-1 text-2xl">{notFound ? '🔍' : '⚠️'}</div>
      <div className="font-semibold">{notFound ? 'ไม่พบข้อมูลที่ต้องการ' : 'โหลดข้อมูลไม่สำเร็จ'}</div>
      <p className="mt-1 text-sm text-stone-500">{notFound ? 'รายการนี้อาจถูกลบหรือลิงก์ไม่ถูกต้อง' : error.message}</p>
      <div className="mt-4 flex justify-center gap-2">
        {backTo && <a className="btn-secondary" href={backTo}>{backLabel}</a>}
        {!notFound && onRetry && <button className="btn-primary" onClick={onRetry}>ลองใหม่</button>}
      </div>
    </div>
  );
}
export const Empty = ({ children }) => <div className="py-10 text-center text-sm text-stone-600">{children}</div>;

/** แถบบนสุดเมื่อเชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — ข้อมูลบนจออาจไม่เป็นปัจจุบัน */
export function OfflineBanner() {
  const [off, setOff] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const onNet = (e) => setOff(!e.detail.online);
    const goOff = () => setOff(true);
    netStatus.addEventListener('change', onNet);
    window.addEventListener('offline', goOff);
    return () => { netStatus.removeEventListener('change', onNet); window.removeEventListener('offline', goOff); };
  }, []);
  if (!off) return null;
  return (
    <div role="alert" className="sticky top-0 z-[55] flex flex-wrap items-center justify-center gap-3 bg-red-700 px-4 py-2 text-center text-sm text-white">
      <span>⚠️ ขาดการเชื่อมต่อเซิร์ฟเวอร์ ข้อมูลบนจออาจไม่เป็นปัจจุบัน ระบบจะลองเชื่อมต่อใหม่อัตโนมัติ</span>
      <button className="rounded-full bg-white/20 px-3 py-1 font-semibold hover:bg-white/30" onClick={() => window.location.reload()}>โหลดหน้าใหม่</button>
    </div>
  );
}

export function AllergyBanner({ allergies, compact }) {
  if (!allergies || !allergies.trim()) return null;
  return (
    <div role="alert" className={`flex items-start gap-2 rounded-xl border-2 border-red-400 bg-red-50 text-red-800 ${compact ? 'p-2 text-sm' : 'p-4'}`}>
      <span className="text-xl leading-none">⚠️</span>
      <div className="whitespace-pre-line"><b>ประวัติแพ้สารเคมี:</b> {allergies}</div>
    </div>
  );
}

/** ป้ายวันเกิด: วันนี้ (เด่น) หรือเดือนนี้ — ร้านใช้ทำโปรวันเกิดเอง */
export const BirthdayTag = ({ today, month }) => (today || month
  ? <span className={`badge gap-1 font-semibold ${today ? 'bg-pink-700 text-white' : 'bg-pink-100 text-pink-800'}`}><span aria-hidden="true">🎂</span>{today ? 'วันเกิดวันนี้' : 'เดือนเกิด'}</span>
  : null);

/** ป้ายแพ้สารแบบมีตัวหนังสือ (ไม่ใช้ ⚠️ อย่างเดียว ซึ่งช่างและ screen reader อาจไม่เข้าใจ) */
export const AllergyTag = () => <span className="badge gap-1 bg-red-100 font-semibold text-red-700"><span aria-hidden="true">⚠️</span>แพ้สาร</span>;

const STOCK_STYLE = { OK: 'bg-emerald-100 text-emerald-700', WARNING: 'bg-amber-100 text-amber-800', CRITICAL: 'bg-red-100 text-red-700' };
const STOCK_TEXT = { OK: 'ปกติ', WARNING: 'ใกล้หมด', CRITICAL: 'หมด' };
export const StockBadge = ({ status }) => <span className={`badge ${STOCK_STYLE[status]}`}>{STOCK_TEXT[status]}</span>;

// ---------- Toast ----------
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, kind = 'success') => {
    const id = Math.random();
    setItems((x) => [...x, { id, text, kind }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), kind === 'error' ? 6000 : 4000);
  }, []);
  // ปุ่มที่เรียก API แล้วล้มเหลวโดยไม่มีใครจัดการ error จะไม่เงียบอีกต่อไป: ขึ้น toast สีแดงแทน
  useEffect(() => {
    const onReject = (e) => {
      const r = e.reason;
      if (r && typeof r === 'object' && 'status' in r && r.message) { push(r.message, 'error'); e.preventDefault(); }
    };
    window.addEventListener('unhandledrejection', onReject);
    return () => window.removeEventListener('unhandledrejection', onReject);
  }, [push]);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 top-4 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:top-auto sm:bottom-4 sm:right-4 sm:items-end" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} role={t.kind === 'error' ? 'alert' : undefined} className={`pointer-events-auto rounded-lg px-4 py-3 text-sm text-white shadow-lg ${t.kind === 'error' ? 'bg-red-600' : t.kind === 'warning' ? 'bg-amber-600' : 'bg-emerald-600'}`}>{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ---------- Dialog (แทน window.prompt / window.confirm) ----------
const DialogCtx = createContext(null);
export function DialogProvider({ children }) {
  const [d, setD] = useState(null);
  const [text, setText] = useState('');
  const [short, setShort] = useState(false);
  const open = useCallback((opts) => new Promise((resolve) => { setText(opts.defaultValue ?? ''); setShort(false); setD({ ...opts, resolve }); }), []);
  const close = (v) => { d?.resolve(v); setD(null); };
  const isPrompt = d?.kind === 'prompt';
  const submit = (e) => {
    e.preventDefault();
    if (!isPrompt) { close(true); return; }
    // สั้นไป: บอกในกล่องเลย ไม่ปิดกล่อง (เดิมปิดแล้วขึ้นแค่ "ข้อมูลไม่ถูกต้อง" ต้องพิมพ์ใหม่)
    if (text.trim().length < (d.minLength || 1)) { setShort(true); return; }
    close(text.trim());
  };
  return (
    <DialogCtx.Provider value={open}>
      {children}
      <Modal open={Boolean(d)} title={d?.title} onClose={() => close(isPrompt ? null : false)}>
        <form onSubmit={submit} className="space-y-4">
          {d?.message && <p className="text-sm text-stone-600">{d.message}</p>}
          {isPrompt && (
            <Field label={d.label || ''}>
              {d.options
                ? <select className="input" autoFocus value={text} onChange={(e) => setText(e.target.value)}>{d.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                : <input className="input" autoFocus value={text} placeholder={d.placeholder} aria-invalid={short || undefined} onChange={(e) => { setText(e.target.value); setShort(false); }} />}
            </Field>
          )}
          {short && <p role="alert" className="text-sm font-medium text-red-700">{d.label || 'ข้อความ'}สั้นไป — พิมพ์อย่างน้อย {d.minLength} ตัวอักษร (ตอนนี้ {text.trim().length})</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => close(isPrompt ? null : false)}>{d?.cancelText || 'ยกเลิก'}</button>
            <button type="submit" className={d?.danger ? 'btn-primary !bg-red-600 hover:!bg-red-700' : 'btn-primary'} disabled={isPrompt && !text.trim()}>{d?.okText || 'ตกลง'}</button>
          </div>
        </form>
      </Modal>
    </DialogCtx.Provider>
  );
}
/** const { ask, confirm } = useDialog(); const reason = await ask({ title, label }); if (await confirm({ title, message })) … */
export function useDialog() {
  const open = useContext(DialogCtx);
  return {
    ask: (opts) => open({ ...opts, kind: 'prompt' }),
    confirm: (opts) => open({ ...opts, kind: 'confirm' }),
  };
}
