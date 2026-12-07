import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { baht, dateTime, PAYMENT_LABEL, today } from '../../lib/format.js';
import { Empty, PageHeader, Spinner, useDialog, useToast } from '../../components/ui.jsx';

export default function Orders() {
  const { can } = useAuth();
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const { data, error, reload } = useApi(can('manager') ? `/orders?from=${from}&to=${to}` : '/orders');
  const toast = useToast();
  const { ask } = useDialog();
  const voidOrder = async (o) => {
    const reason = await ask({ title: `ถอยบิล R${String(o.order_id).padStart(6, '0')}`, message: 'สต๊อกและ Voucher ที่ใช้ในบิลนี้จะถูกคืน', label: 'เหตุผลที่ถอยบิล', okText: 'ถอยบิล', danger: true });
    if (!reason) return;
    try { await api(`/orders/${o.order_id}/void`, { method: 'POST', body: { reason } }); toast('ถอยบิลแล้ว'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const total = (data || []).filter((o) => o.status === 'COMPLETED').reduce((s, o) => s + Number(o.net_amount), 0);
  return (
    <>
      <PageHeader title={can('manager') ? 'บิลขาย' : 'บิลวันนี้'} subtitle={`ยอดสุทธิ ${baht(total)}`}
        actions={can('manager') && <><input type="date" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /><input type="date" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="card overflow-x-auto p-0">
        {data?.length === 0 && <Empty>ยังไม่มีบิล</Empty>}
        {data?.length > 0 && (
          <table className="table">
            <thead><tr><th>เลขที่</th><th>เวลา</th><th>ลูกค้า</th><th>โต๊ะ</th><th className="text-right">สุทธิ</th><th>ชำระ</th><th>ผู้รับเงิน</th><th /></tr></thead>
            <tbody>
              {data.map((o) => (
                <tr key={o.order_id} className={o.status === 'VOIDED' ? 'text-stone-400 line-through' : ''}>
                  <td><Link className="text-brand-600" to={`/receipt/${o.order_id}`}>R{String(o.order_id).padStart(6, '0')}</Link></td>
                  <td>{dateTime(o.order_date)}</td><td>{o.customer_name || '-'}</td><td>{o.table_number || '-'}</td>
                  <td className="text-right">{baht(o.net_amount)}</td><td>{PAYMENT_LABEL[o.payment_method] || o.payment_method}</td><td>{o.cashier_name || '-'}</td>
                  <td className="text-right">{o.status === 'COMPLETED' && can('manager') && <button className="text-sm text-red-600 no-underline" onClick={() => voidOrder(o)}>ถอยบิล</button>}{o.status === 'VOIDED' && <span className="badge bg-red-100 text-red-700 no-underline">ถอยแล้ว</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
