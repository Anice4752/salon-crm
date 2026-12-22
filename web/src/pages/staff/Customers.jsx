import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import CustomerPicker from '../../components/CustomerPicker.jsx';
import { PageHeader } from '../../components/ui.jsx';
import { useUnsavedGuard } from '../../components/useUnsavedGuard.js';

export default function Customers() {
  const [c, setC] = useState(null);
  const [dirty, setDirty] = useState(false);
  const nav = useNavigate();
  useUnsavedGuard(dirty, 'ข้อมูลลูกค้าใหม่ที่กรอกไว้จะหาย');
  useEffect(() => { if (c) nav(`/customers/${c.customer_id}`); }, [c, nav]);
  return (
    <>
      <PageHeader title="ลูกค้า" subtitle="ค้นหาด้วยเบอร์โทรเพื่อดูประวัติแพ้สารเคมีทันที" actions={<Link className="btn-secondary" to="/admin/qr">QR ลงทะเบียนลูกค้า</Link>} />
      <div className="card max-w-xl"><CustomerPicker value={null} onChange={setC} onDirtyChange={setDirty} /></div>
    </>
  );
}
