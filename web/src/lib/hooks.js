import { useCallback, useEffect, useRef, useState } from 'react';
import { api, netStatus } from './api.js';
import { formDirty, nextDraft } from './draft.js';
import { leaveGuard } from './leave-guard.js';

/** ชื่อ event ที่หน้าแจ้งเตือนส่งหลัง "อ่านทั้งหมดแล้ว" เพื่อให้กระดิ่งใน Layout โหลดใหม่ทันที */
export const ALERTS_CHANGED = 'alerts-changed';

/** โหลดข้อมูลจาก API (รองรับ Polling ด้วย intervalMs ตาม TechStack ข้อ 2)
 *  - คืน error ให้หน้าแสดงข้อความ + ปุ่มลองใหม่
 *  - ไม่เอาผลของ path เก่ามาทับ path ใหม่ (เช่น กดเปลี่ยนเดือนเร็วๆ)
 *  - โหลดใหม่อัตโนมัติเมื่อเน็ตกลับมา */
export function useApi(path, { intervalMs, enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(Boolean(path && enabled));
  const pathRef = useRef(path);
  pathRef.current = path;

  const reload = useCallback(async () => {
    const p = pathRef.current;
    if (!p) return;
    try {
      const d = await api(p);
      if (pathRef.current === p) { setData(d); setError(null); }
    } catch (e) {
      if (pathRef.current === p) setError(e);
    } finally {
      if (pathRef.current === p) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!path || !enabled) return undefined;
    setLoading(true);
    reload();
    const back = (e) => { if (!e.detail || e.detail.online) reload(); };
    netStatus.addEventListener('change', back);
    window.addEventListener('online', back);
    const t = intervalMs ? setInterval(() => { if (!document.hidden) reload(); }, intervalMs) : null;
    return () => { if (t) clearInterval(t); netStatus.removeEventListener('change', back); window.removeEventListener('online', back); };
  }, [path, intervalMs, enabled, reload]);

  return { data, error, loading, reload, setData };
}

/** const [busy, run] = useBusy(); <button disabled={busy} onClick={() => run(save)}>
 *  กันกดซ้ำ: ระหว่างที่ยังทำงานไม่เสร็จ การเรียก run ซ้ำจะถูกข้าม (ใช้ ref จึงกันการคลิกสองครั้งในจังหวะเดียวกันได้) */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const run = useCallback(async (fn) => {
    if (pending.current) return undefined;
    pending.current = true;
    setBusy(true);
    try {
      return await fn();
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }, []);
  return [busy, run];
}

/** ระหว่าง active: ปุ่ม Back เรียก onBack แทนการออกจากหน้า · dirty: Refresh/ปิดแท็บแล้วเบราว์เซอร์ถามก่อน */
export function useLeaveGuard(active, onBack, dirty = false) {
  const cb = useRef(onBack);
  cb.current = onBack;
  useEffect(() => (active ? leaveGuard().add(() => cb.current?.()) : undefined), [active]);
  useEffect(() => {
    if (!active || !dirty) return undefined;
    const warn = (e) => { if (leaveGuard().released()) return; e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [active, dirty]);
}

let leaving = false; // ผู้ใช้ตอบ "ออก" แล้ว: กดปุ่มเดิมซ้ำโดยไม่ถามอีก (มีหลายฟอร์มค้างก็ถามครั้งเดียว)
/** ระหว่าง dirty: กดลิงก์ไปหน้าอื่น (เมนู, ← กลับ) หรือปุ่มที่มี data-leave → เรียก onLeave(go) แทน; go() = ไปต่อตามที่กด */
export function useLinkGuard(dirty, onLeave) {
  const cb = useRef(onLeave);
  cb.current = onLeave;
  useEffect(() => {
    if (!dirty) return undefined;
    const click = (e) => {
      if (leaving || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const el = e.target.closest?.('a[href], [data-leave]');
      if (!el || el.target === '_blank' || el.hasAttribute('download') || el.closest('[role="dialog"]')) return;
      e.preventDefault(); e.stopImmediatePropagation();
      cb.current(() => { leaving = true; try { el.click(); } finally { leaving = false; } });
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, [dirty]);
}

/** const [f, setF, dirty] = useDraft(); — ใช้แทน useState(null) ของฟอร์มในกล่อง
 *  setF(ค่าเริ่ม) = เปิดกล่อง, setF(null) = ปิด, dirty = มีข้อมูลที่ยังไม่บันทึก (ส่งให้ <Modal dirty>) */
export function useDraft() {
  const [s, setS] = useState({ f: null, base: null });
  const setF = useCallback((next) => setS((cur) => nextDraft(cur, next)), []);
  return [s.f, setF, formDirty(s.base, s.f)];
}
