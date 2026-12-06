import { createContext, useCallback, useContext, useState } from 'react';

export function Modal({ open, title, onClose, children, wide }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}
        onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="rounded-full p-1 text-stone-400 hover:bg-stone-100" onClick={onClose} aria-label="ปิด">✕</button>
        </div>
        {children}
      </div>
    </div>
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
    {hint && <span className="mt-1 block text-xs text-stone-400">{hint}</span>}
  </label>
);

export function ErrorText({ error }) {
  if (!error) return null;
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {error.message}
      {Array.isArray(error.details) && (
        <ul className="mt-1 list-disc pl-5">
          {error.details.map((d, i) => (
            <li key={i}>{d.product_name ? `${d.product_name}: คงเหลือ ${d.current_stock} ${d.unit || ''} ต้องใช้ ${d.quantity_used ?? d.required}` : `${d.path}: ${d.message}`}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const Spinner = () => <div className="py-10 text-center text-stone-400">กำลังโหลด…</div>;
export const Empty = ({ children }) => <div className="py-10 text-center text-sm text-stone-400">{children}</div>;

export function AllergyBanner({ allergies, compact }) {
  if (!allergies || !allergies.trim()) return null;
  return (
    <div role="alert" className={`flex items-start gap-2 rounded-xl border-2 border-red-400 bg-red-50 text-red-800 ${compact ? 'p-2 text-sm' : 'p-4'}`}>
      <span className="text-xl leading-none">⚠️</span>
      <div><b>ประวัติแพ้สารเคมี:</b> {allergies}</div>
    </div>
  );
}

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
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} className={`rounded-lg px-4 py-3 text-sm text-white shadow-lg ${t.kind === 'error' ? 'bg-red-600' : t.kind === 'warning' ? 'bg-amber-600' : 'bg-emerald-600'}`}>{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
