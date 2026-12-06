import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

/** โหลดข้อมูลจาก API (รองรับ Polling ด้วย intervalMs ตาม TechStack ข้อ 2) */
export function useApi(path, { intervalMs, enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(Boolean(path && enabled));
  const pathRef = useRef(path);
  pathRef.current = path;

  const reload = useCallback(async () => {
    if (!pathRef.current) return;
    try {
      const d = await api(pathRef.current);
      setData(d); setError(null);
    } catch (e) { setError(e); } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!path || !enabled) return undefined;
    setLoading(true);
    reload();
    if (!intervalMs) return undefined;
    const t = setInterval(() => { if (!document.hidden) reload(); }, intervalMs);
    return () => clearInterval(t);
  }, [path, intervalMs, enabled, reload]);

  return { data, error, loading, reload, setData };
}
