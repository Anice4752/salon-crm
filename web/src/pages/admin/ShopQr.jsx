import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { PageHeader } from '../../components/ui.jsx';
import { customerRegisterUrl } from '../../lib/customerWeb.js';

/** FR-09: QR ให้ลูกค้าสแกนลงทะเบียนเอง — สมัครได้ทางเดียวคือเว็บลูกค้า */
export default function ShopQr() {
  const url = customerRegisterUrl();
  const [img, setImg] = useState('');
  useEffect(() => { QRCode.toDataURL(url, { width: 400, margin: 1 }).then(setImg); }, [url]);
  return (
    <>
      <PageHeader title="QR Code ลงทะเบียนลูกค้า" subtitle="พิมพ์ติดหน้าร้าน ลูกค้าสแกนเพื่อลงทะเบียน หรือเข้าดูประวัติและ Voucher คงเหลือ" actions={<button className="btn-primary print:hidden" onClick={() => window.print()}>พิมพ์</button>} />
      <div className="card mx-auto max-w-sm text-center">
        {img && <img alt="QR Code สำหรับลูกค้าสแกนลงทะเบียนสมาชิก" src={img} width={288} height={288} loading="lazy" className="mx-auto w-72" />}
        <div className="mt-2 text-lg font-semibold">สแกนเพื่อลงทะเบียนสมาชิก</div>
        <div className="text-sm text-stone-500">ดูประวัติทำผม และ Voucher/Package คงเหลือได้เอง</div>
        <div className="mt-2 break-all text-xs text-stone-600">{url}</div>
      </div>
    </>
  );
}
