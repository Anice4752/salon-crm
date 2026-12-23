import { useEffect, useRef, useState } from 'react';
import { scanGate } from '../lib/receive.js';
import { unlockSound } from '../lib/beep.js';

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code'];
const EVERY_MS = 120;

let loading = null;
/** ตัวอ่านโหลดเมื่อเปิดกล้องครั้งแรกเท่านั้น และไฟล์ .wasm มาจากเว็บเราเอง (ค่าเดิมของแพ็กเกจดึงจาก CDN ภายนอก)
 *  ใช้ตัวนี้ทุกเครื่อง ไม่ใช้ของเบราว์เซอร์: Safari ไม่มี และแต่ละเครื่องอ่านได้ไม่เท่ากัน */
function loadDetector() {
  loading ??= Promise.all([import('barcode-detector/ponyfill'), import('zxing-wasm/reader/zxing_reader.wasm?url')])
    .then(async ([{ BarcodeDetector, prepareZXingModule }, { default: url }]) => {
      await prepareZXingModule({ overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? url : prefix + path) }, fireImmediately: true });
      return new BarcodeDetector({ formats: FORMATS });
    })
    .catch((e) => { loading = null; throw e; }); // เน็ตหลุดตอนโหลด: กดเปิดกล้องใหม่แล้วลองอีกครั้งได้
  return loading;
}

const cameraError = (e) => {
  if (!navigator.mediaDevices?.getUserMedia) return 'เปิดกล้องไม่ได้ เพราะหน้านี้ไม่ได้เปิดผ่าน https';
  if (e?.name === 'NotAllowedError') return 'ยังไม่ได้อนุญาตให้ใช้กล้อง กดอนุญาตให้ใช้กล้องในการตั้งค่าของเบราว์เซอร์ แล้วเปิดใหม่';
  if (['NotFoundError', 'OverconstrainedError'].includes(e?.name)) return 'ไม่พบกล้องในเครื่องนี้';
  if (e?.name === 'NotReadableError') return 'กล้องถูกแอปอื่นใช้อยู่ ปิดแอปนั้นแล้วเปิดใหม่';
  return 'เปิดกล้องไม่สำเร็จ ลองเปิดใหม่อีกครั้ง';
};

/** กล้องสแกนบาร์โค้ด/QR: เรียก onCode(เลข) หนึ่งครั้งต่อการหยิบของมาส่องหนึ่งครั้ง · paused = เห็นภาพแต่ไม่นับ (มีกล่องคำถามเปิดอยู่) */
export default function BarcodeScanner({ onCode, paused = false }) {
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const [torch, setTorch] = useState(null); // null = กล้องนี้ไม่มีไฟ
  const video = useRef(null);
  const track = useRef(null);
  const live = useRef({});
  live.current = { onCode, paused };

  useEffect(() => {
    if (!on) return undefined;
    let stopped = false; let timer; let stream;
    const gate = scanGate();
    const fail = (e) => { if (!stopped) { setError(cameraError(e)); setOn(false); } };
    const look = async (detector) => {
      const v = video.current;
      if (stopped || !v) return;
      try {
        if (!document.hidden && v.readyState >= 2 && v.videoWidth) {
          const found = await detector.detect(v);
          if (stopped) return;
          // เห็นหลายเลขพร้อมกัน (เช่นแผ่น QR รวม): เอาอันที่ใกล้กลางภาพที่สุด
          const off = ({ boundingBox: b }) => Math.hypot(b.x + b.width / 2 - v.videoWidth / 2, b.y + b.height / 2 - v.videoHeight / 2);
          const best = found.filter((f) => f.rawValue).sort((a, b) => off(a) - off(b))[0];
          // ถามกล่องอยู่ก็ยังจำว่าเห็นอะไร: ปิดกล่องทั้งที่ยังถือขวดเดิมค้างไว้ ต้องไม่นับซ้ำหรือถามซ้ำ
          if (best && gate(best.rawValue, performance.now()) && !live.current.paused) live.current.onCode(best.rawValue);
        }
      } catch (e) { console.warn('scan', e); /* ภาพนี้อ่านไม่ได้ ลองภาพถัดไป */ }
      if (!stopped) timer = setTimeout(() => look(detector), EVERY_MS);
    };
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera api');
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        const [t] = stream.getVideoTracks();
        track.current = t;
        t.addEventListener('ended', () => fail()); // ล็อกจอ/สลับแอปแล้วระบบตัดกล้อง
        setTorch(t.getCapabilities?.().torch ? false : null);
        video.current.srcObject = stream;
        await video.current.play().catch(() => {});
        const detector = await loadDetector();
        if (stopped) return;
        setReady(true);
        look(detector);
      } catch (e) { fail(e); }
    })();
    return () => { stopped = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); track.current = null; setReady(false); setTorch(null); };
  }, [on]);

  const flash = async () => {
    try { await track.current?.applyConstraints({ advanced: [{ torch: !torch }] }); setTorch(!torch); } catch { setTorch(null); }
  };

  if (!on) {
    return (
      <div>
        <button type="button" className="btn-primary btn-lg w-full" onClick={() => { unlockSound(); setError(null); setOn(true); }}>📷 เปิดกล้องสแกน</button>
        {error && <p role="alert" className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error} — ระหว่างนี้พิมพ์ชื่อหรือเลขในช่องด้านล่างแทนได้</p>}
      </div>
    );
  }
  return (
    <div>
      <div className="relative overflow-hidden rounded-xl bg-black">
        <video ref={video} playsInline muted aria-label="ภาพจากกล้อง" className="h-[34dvh] min-h-52 w-full object-cover" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-[12%] top-1/2 h-24 -translate-y-1/2 rounded-xl border-2 border-white/90" />
        {!ready && <div role="status" className="absolute inset-0 flex items-center justify-center bg-black/60 text-sm text-white">กำลังเปิดกล้อง…</div>}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs text-stone-600">ให้บาร์โค้ดอยู่ในกรอบ · จะนับชิ้นต่อไปให้ยกออกก่อนแล้วส่องใหม่</span>
        <span className="flex shrink-0 gap-2">
          {torch !== null && <button type="button" className="btn-secondary px-3" aria-pressed={torch} onClick={flash}>🔦 ไฟ</button>}
          <button type="button" className="btn-secondary px-3" onClick={() => setOn(false)}>ปิดกล้อง</button>
        </span>
      </div>
    </div>
  );
}
