import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { useApi } from '../../lib/hooks.js';
import { shopCode } from '../../lib/receive.js';
import { Empty, PageHeader, Spinner } from '../../components/ui.jsx';

/** QR ของร้านสำหรับสินค้าที่ไม่มีบาร์โค้ด: ติดที่ชั้นวาง หรือพิมพ์รวมเป็นแผ่นไว้ตรงจุดรับของ */
export default function StockQr() {
  const { data, error, reload } = useApi('/products');
  const [picked, setPicked] = useState(null); // null = ยังไม่แก้ → เลือกตัวที่ไม่มีบาร์โค้ดให้
  const [q, setQ] = useState('');
  const chosen = useMemo(() => picked ?? new Set((data || []).filter((p) => !p.barcode).map((p) => p.product_id)), [picked, data]);
  if (!data) return <><PageHeader title="พิมพ์ QR สินค้า" /><Spinner error={error} onRetry={reload} /></>;
  const list = data.filter((p) => p.product_name.toLowerCase().includes(q.trim().toLowerCase()));
  const sheet = data.filter((p) => chosen.has(p.product_id));
  const toggle = (id) => { const n = new Set(chosen); if (!n.delete(id)) n.add(id); setPicked(n); };
  return (
    <>
      <div className="print:hidden">
        <PageHeader title="พิมพ์ QR สินค้า" subtitle="สำหรับของที่ไม่มีบาร์โค้ดติดมา ติดที่ชั้นวางตัวละใบ หรือวางทั้งแผ่นไว้ตรงจุดรับของ" actions={<button type="button" className="btn-primary" disabled={!sheet.length} onClick={() => window.print()}>พิมพ์</button>} />
        <div className="card mb-6">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input aria-label="ค้นหาสินค้า" className="input w-56" placeholder="ค้นหา…" value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="button" className="btn-link" onClick={() => setPicked(new Set([...chosen, ...list.map((p) => p.product_id)]))}>เลือกทั้งหมด</button>
            <button type="button" className="btn-link" onClick={() => setPicked(new Set())}>ไม่เลือกเลย</button>
            <span className="text-sm text-stone-600">เลือกไว้ {sheet.length} ตัว</span>
          </div>
          <div className="grid max-h-72 gap-x-4 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => <label key={p.product_id} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 shrink-0" checked={chosen.has(p.product_id)} onChange={() => toggle(p.product_id)} />{p.product_name}</label>)}
          </div>
          {list.length === 0 && <Empty>ไม่พบสินค้า “{q.trim()}”</Empty>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3">
        {sheet.map((p) => <Label key={p.product_id} product={p} />)}
      </div>
    </>
  );
}

function Label({ product }) {
  const [src, setSrc] = useState('');
  const code = shopCode(product.product_id);
  useEffect(() => { let on = true; QRCode.toDataURL(code, { width: 320, margin: 4 }).then((s) => { if (on) setSrc(s); }); return () => { on = false; }; }, [code]);
  return (
    <div className="break-inside-avoid rounded-xl border border-line bg-white p-3 text-center">
      {src && <img alt={`QR ${product.product_name}`} src={src} width={160} height={160} className="mx-auto h-40 w-40" />}
      <div className="text-sm font-semibold leading-snug">{product.product_name}</div>
      <div className="text-xs text-stone-600">{code}</div>
    </div>
  );
}
