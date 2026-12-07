import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api } from './api';

/** โหลดข้อมูล + Polling เมื่อหน้าจออยู่ด้านหน้า (TechStack: REST + Polling) */
export function useApi(path, { intervalMs } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(Boolean(path));
  const pathRef = useRef(path);
  pathRef.current = path;

  const reload = useCallback(async () => {
    if (!pathRef.current) return;
    try { setData(await api(pathRef.current)); setError(null); } catch (e) { setError(e); } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (path) { setLoading(true); reload(); } }, [path, reload]);

  useFocusEffect(useCallback(() => {
    if (!intervalMs || !pathRef.current) return undefined;
    reload();
    const t = setInterval(() => { if (AppState.currentState === 'active') reload(); }, intervalMs);
    return () => clearInterval(t);
  }, [intervalMs, reload]));

  return { data, error, loading, reload };
}

/** const [busy, run] = useBusy(); <Button loading={busy} onPress={() => run(save)} />
 *  กันกดซ้ำ: ระหว่างที่ยังทำงานไม่เสร็จ การเรียก run ซ้ำจะถูกข้าม */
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
