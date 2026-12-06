import { useCallback, useEffect, useRef, useState } from 'react';
import { api, netStatus } from './api.js';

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
