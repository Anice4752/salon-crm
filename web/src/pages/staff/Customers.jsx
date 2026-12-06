import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import CustomerPicker from '../../components/CustomerPicker.jsx';
import { PageHeader } from '../../components/ui.jsx';

export default function Customers() {
  const [c, setC] = useState(null);
  const nav = useNavigate();
  useEffect(() => { if (c) nav(`/customers/${c.customer_id}`); }, [c, nav]);
  return (
    <>
      <PageHeader title="ลูกค้า" subtitle="ค้นหาด้วยเบอร์โทรเพื่อดูประวัติแพ้สารเคมีทันที" actions={<Link className="btn-secondary" to="/admin/qr">QR ลงทะเบียนลูกค้า</Link>} />
      <div className="card max-w-xl"><CustomerPicker value={null} onChange={setC} /></div>
    </>
  );
}
