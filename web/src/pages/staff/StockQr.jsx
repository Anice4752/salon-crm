import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useApi } from '../../lib/hooks.js';
import { canonical, ean13Bits } from '../../lib/barcode.js';
import { shopCode } from '../../lib/receive.js';
import { Empty, PageHeader, Spinner } from '../../components/ui.jsx';

/** เลือกให้ก่อน: แบบ QR = ของที่ไม่มีบาร์โค้ด · แบบแท่ง = เลขที่ร้านสร้างเอง (ขึ้นต้น 20) */
const PRESET = { qr: (p) => !p.barcode, bars: (p) => /^20\d{11}$/.test(p.barcode || '') };

/** ป้ายของร้านสำหรับสินค้าที่ไม่มีบาร์โค้ดติดมา: ติดที่ชั้นวาง หรือพิมพ์รวมเป็นแผ่นไว้ตรงจุดรับของ */
export default function StockQr() {
  const { data, error, reload } = useApi('/products');
  const [kind, setKind] = useState('qr');
  const [picked, setPicked] = useState({}); // แบบที่ยังไม่แก้ = ใช้ PRESET
  const [q, setQ] = useState('');
  if (!data) return <><PageHeader title="พิมพ์ QR สินค้า" /><Spinner error={error} onRetry={reload} /></>;
  const chosen = picked[kind] ?? new Set(data.filter(PRESET[kind]).map((p) => p.product_id));
  const pick = (set) => setPicked({ ...picked, [kind]: set });
  const list = data.filter((p) => p.product_name.toLowerCase().includes(q.trim().toLowerCase()));
  const wanted = data.filter((p) => chosen.has(p.product_id));
  const sheet = kind === 'bars' ? wanted.filter((p) => ean13Bits(p.barcode)) : wanted;
  const cannot = wanted.filter((p) => !sheet.includes(p));
  const toggle = (id) => { const n = new Set(chosen); if (!n.delete(id)) n.add(id); pick(n); };
  return (
    <>
      <div className="print:hidden">
        <PageHeader title="พิมพ์ QR สินค้า" subtitle="สำหรับของที่ไม่มีบาร์โค้ดติดมา ติดที่ชั้นวางตัวละใบ หรือวางทั้งแผ่นไว้ตรงจุดรับของ" actions={<button type="button" className="btn-primary" disabled={!sheet.length} onClick={() => window.print()}>พิมพ์</button>} />
        <div className="card mb-6">
          <fieldset className="mb-3 flex flex-wrap items-center gap-x-5">
            <legend className="label">แบบที่พิมพ์</legend>
            {[['qr', 'QR (ใช้ได้ทันที ไม่ต้องตั้งเลข)'], ['bars', 'บาร์โค้ดแท่ง (ใช้เลข 12–13 หลักของสินค้า)']].map(([k, text]) => (
              <label key={k} className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name="kind" className="h-5 w-5" checked={kind === k} onChange={() => setKind(k)} />{text}</label>
            ))}
          </fieldset>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input aria-label="ค้นหาสินค้า" className="input w-56" placeholder="ค้นหา…" value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="button" className="btn-link" onClick={() => pick(new Set([...chosen, ...list.map((p) => p.product_id)]))}>เลือกทั้งหมด</button>
            <button type="button" className="btn-link" onClick={() => pick(new Set())}>ไม่เลือกเลย</button>
            <span className="text-sm text-stone-600">เลือกไว้ {wanted.length} ตัว</span>
          </div>
          <div className="grid max-h-72 gap-x-4 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => <label key={p.product_id} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 shrink-0" checked={chosen.has(p.product_id)} onChange={() => toggle(p.product_id)} />{p.product_name}</label>)}
          </div>
          {list.length === 0 && <Empty>ไม่พบสินค้า “{q.trim()}”</Empty>}
          {cannot.length > 0 && <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">⚠️ พิมพ์เป็นแท่งไม่ได้ เพราะยังไม่มีเลข 12–13 หลักที่ถูกต้อง: {cannot.map((p) => p.product_name).join(', ')} — ให้ผู้ดูแลระบบตั้งเลขที่หน้า “สินค้า &amp; Threshold” หรือพิมพ์แบบ QR แทน</p>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3">
        {sheet.map((p) => (kind === 'bars' ? <Bars key={p.product_id} product={p} /> : <Label key={p.product_id} product={p} />))}
      </div>
    </>
  );
}

const Card = ({ product, code, children }) => (
  <div className="break-inside-avoid rounded-xl border border-line bg-white p-3 text-center">
    {children}
    <div className="text-sm font-semibold leading-snug">{product.product_name}</div>
    <div className="text-xs text-stone-600">{code}</div>
  </div>
);

function Label({ product }) {
  const [src, setSrc] = useState('');
  const code = shopCode(product.product_id);
  useEffect(() => { let on = true; QRCode.toDataURL(code, { width: 320, margin: 4 }).then((s) => { if (on) setSrc(s); }); return () => { on = false; }; }, [code]);
  return <Card product={product} code={code}>{src && <img alt={`QR ${product.product_name}`} src={src} width={160} height={160} className="mx-auto h-40 w-40" />}</Card>;
}

/** แท่ง EAN-13 มีขอบขาวข้างละ 11 ช่องตามมาตรฐาน (ไม่มีขอบ เครื่องอ่านไม่ติด) */
function Bars({ product }) {
  const bits = ean13Bits(product.barcode);
  return (
    <Card product={product} code={canonical(product.barcode)}>
      <svg role="img" aria-label={`บาร์โค้ด ${product.product_name}`} viewBox="0 0 117 50" shapeRendering="crispEdges" className="mx-auto w-full max-w-60">
        <rect width="117" height="50" fill="#fff" />
        {[...bits.matchAll(/1+/g)].map((m) => <rect key={m.index} x={11 + m.index} y="3" width={m[0].length} height="44" fill="#000" />)}
      </svg>
    </Card>
  );
}
