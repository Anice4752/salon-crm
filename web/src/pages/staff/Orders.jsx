import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../../lib/api.js';
import { useApi, useBusy } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { baht, dateTime, today } from '../../lib/format.js';
import { Empty, PageHeader, Spinner, useDialog, useToast } from '../../components/ui.jsx';
import { receiptNo, voidLine } from '../../lib/bills.js';
import { paymentText } from '../../lib/payment.js';
import { rangeError } from '../../lib/date-range.js';

export default function Orders() {
  const { can } = useAuth();
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const bad = can('manager') ? rangeError(from, to) : '';
  const { data: loaded, error, reload } = useApi(bad ? null : can('manager') ? `/orders?from=${from}&to=${to}` : '/orders');
  const data = bad ? [] : loaded; // ช่วงวันที่ใช้ไม่ได้: ไม่แสดงบิลและยอดของช่วงเก่า
  const toast = useToast();
  const { ask } = useDialog();
  const [saving, setSaving] = useState(null); // บิลที่กำลังถอย/แก้: บอกทันทีหลังปิดกล่องเหตุผล และกดซ้ำไม่ได้
  const [, run] = useBusy();
  const working = (o, fn) => run(async () => { setSaving(o.order_id); try { await fn(); } finally { setSaving(null); } });
  const nav = useNavigate();
  // แก้ไขบิล: ถอยบิลนี้แล้วเปิดบิลใหม่ที่มีรายการเดิม (ไม่ตัดสต๊อกซ้ำ) ให้แก้แล้วรับเงินใหม่
  const correctOrder = async (o) => {
    const reason = await ask({ title: `แก้ไขบิล ${receiptNo(o.order_id)}`, message: 'บิลนี้จะถูกถอย แล้วระบบเปิดบิลใหม่ที่มีรายการเดิมให้แก้และรับเงินใหม่ (ไม่ตัดสต๊อกซ้ำ) แพ็กเกจที่ใช้ในบิลนี้จะถูกคืนก่อน', label: 'แก้เพราะอะไร', minLength: 3, okText: 'แก้ไขบิล' });
    if (!reason) return;
    await working(o, async () => {
      try { const r = await api(`/orders/${o.order_id}/correct`, { method: 'POST', body: { reason } }); toast('เปิดบิลแก้ไขแล้ว'); nav(`/sessions/${r.session_id}`); } catch (e) { toast(e.message, 'error'); }
    });
  };
  const voidOrder = async (o) => {
    const reason = await ask({ title: `ถอยบิล (คืนเงิน) ${receiptNo(o.order_id)}`, message: 'ใช้เมื่อคืนเงินทั้งบิลโดยไม่คิดเงินใหม่ แพ็กเกจที่ใช้ในบิลนี้จะถูกคืน และสินค้าหน้าร้านในบิลจะกลับเข้าสต๊อก (ถ้าของเสียแล้ว ให้ตัดเป็นของเสียที่หน้าสต๊อก) ถ้าแค่คิดเงินผิดให้ใช้ "แก้ไขบิล"', label: 'เหตุผลที่ถอยบิล', minLength: 3, okText: 'ถอยบิล', danger: true });
    if (!reason) return;
    await working(o, async () => {
      try { const r = await api(`/orders/${o.order_id}/void`, { method: 'POST', body: { reason } }); toast(r.lines.some((l) => l.item_type === 'PRODUCT') ? 'ถอยบิลแล้ว — สินค้าหน้าร้านกลับเข้าสต๊อกแล้ว' : 'ถอยบิลแล้ว'); await reload(); } catch (e) { toast(e.message, 'error'); }
    });
  };
  const total = (data || []).filter((o) => o.status === 'COMPLETED').reduce((s, o) => s + Number(o.net_amount), 0);
  return (
    <>
      <PageHeader title={can('manager') ? 'บิลขาย' : 'บิลวันนี้'} subtitle={`ยอดสุทธิ ${baht(total)}`}
        actions={can('manager') && <><input type="date" aria-label="ตั้งแต่วันที่" className="input w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /><input type="date" aria-label="ถึงวันที่" className="input w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></>} />
      {!data && <Spinner error={error} onRetry={reload} />}
      <div className="card overflow-x-auto p-0">
        {data?.length === 0 && <Empty>{bad || 'ยังไม่มีบิล'}</Empty>}
        {data?.length > 0 && (
          <table role="table" className={`table table-cards table-cards-two ${can('manager') ? 'table-actions' : ''}`}>
            <thead><tr><th scope="col">เลขที่</th><th scope="col">เวลา</th><th scope="col">ลูกค้า</th><th scope="col">โต๊ะ</th><th scope="col" className="text-right">สุทธิ</th><th scope="col">ชำระ</th><th scope="col">ผู้รับเงิน</th><th scope="col"><span className="sr-only">จัดการ</span></th></tr></thead>
            <tbody>
              {data.map((o) => (
                <tr key={o.order_id} role="row" aria-busy={saving === o.order_id} className={o.status === 'VOIDED' ? 'text-stone-600' : ''}>
                  <td role="cell">
                    {o.status === 'IN_SERVICE' ? <Link className="btn-row -ml-1.5 text-brand-600" to={`/sessions/${o.session_id}`}>{receiptNo(o.order_id)}</Link> : <Link className="btn-row -ml-1.5 text-brand-600" to={`/receipt/${o.order_id}`}>{receiptNo(o.order_id)}</Link>}
                    {o.corrects_order_id && <div className="text-xs text-stone-600">แก้ไขจาก <Link className="underline" to={`/receipt/${o.corrects_order_id}`}>{receiptNo(o.corrects_order_id)}</Link></div>}
                  </td>
                  <td role="cell" data-label="เวลา">{dateTime(o.order_date)}</td><td role="cell" data-label="ลูกค้า">{o.customer_name || '-'}</td><td role="cell" data-label="โต๊ะ">{o.table_number || (o.corrects_order_id ? 'บิลแก้ไข' : !o.session_id ? 'ขายแพ็กเกจ' : '-')}</td>
                  <td role="cell" data-label="สุทธิ" className={`text-right ${o.status === 'VOIDED' ? 'line-through' : ''}`}>{baht(o.net_amount)}</td><td role="cell" data-label="ชำระ">{paymentText(o)}</td><td role="cell" data-label="ผู้รับเงิน">{o.cashier_name || '-'}</td>
                  <td role="cell" className="text-right">
                    {saving === o.order_id ? <span role="status" className="text-sm text-stone-600">กำลังบันทึก…</span> : o.status === 'COMPLETED' && can('manager') && <span className="whitespace-nowrap">{o.session_id && <button className="btn-link" onClick={() => correctOrder(o)}>แก้ไขบิล</button>}{' '}<button className="btn-link-danger" onClick={() => voidOrder(o)}>ถอยบิล (คืนเงิน)</button></span>}
                    {o.status === 'IN_SERVICE' && <Link to={`/sessions/${o.session_id}`} className="badge bg-amber-100 text-amber-900">บิลแก้ไขค้างจ่าย</Link>}
                    {o.status === 'VOIDED' && (o.corrected_by_order_id
                      ? <Link to={`/receipt/${o.corrected_by_order_id}`} className="badge bg-amber-100 text-amber-900">แก้ไขเป็น {receiptNo(o.corrected_by_order_id)}</Link>
                      : <span className="badge bg-red-100 text-red-700">ถอยแล้ว</span>)}
                    {o.status === 'VOIDED' && <div className="text-xs text-stone-600">{voidLine(o)}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
