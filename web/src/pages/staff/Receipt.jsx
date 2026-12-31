import { Link, useParams } from 'react-router';
import { useApi } from '../../lib/hooks.js';
import { baht, date, dateTime, PAYMENT_LABEL } from '../../lib/format.js';
import { Spinner } from '../../components/ui.jsx';
import { paymentText } from '../../lib/payment.js';
import { voidLine } from '../../lib/bills.js';

export default function Receipt() {
  const { id } = useParams();
  const { data: r, error, reload } = useApi(`/orders/${id}/receipt`);
  if (!r) return <div className="p-4"><Spinner error={error} onRetry={reload} backTo="/orders" backLabel="← ไปหน้าบิลวันนี้" /></div>;
  const isSale = !r.session_id && r.lines.length === 0; // บิลขายแพ็กเกจ
  return (
    <div className="min-h-screen bg-stone-100 p-4 print:bg-white print:p-0">
      <div className="mx-auto mb-3 flex max-w-sm justify-between print:hidden">
        {isSale && r.customer_id ? <Link to={`/customers/${r.customer_id}`} className="btn-secondary">← กลับหน้าลูกค้า</Link> : <Link to="/tables" className="btn-secondary">← กลับหน้าโต๊ะ</Link>}
        <button className="btn-primary" onClick={() => window.print()}>พิมพ์ใบเสร็จ</button>
      </div>
      <div className="mx-auto max-w-sm bg-white p-5 font-mono text-sm shadow print:shadow-none">
        <div className="text-center">
          <div className="text-lg font-bold">{r.shop_name}</div>
          <h1>ใบเสร็จรับเงิน {r.receipt_no}</h1>
          <div className="text-xs">{dateTime(r.order_date)}</div>
        </div>
        {r.status === 'VOIDED' && (
          <div className="my-2 border-2 border-red-600 p-1 text-center text-red-700">
            <div className="font-bold">ยกเลิกแล้ว</div>
            <div className="text-xs">{voidLine(r)}</div>
            {r.corrected_by && <div className="text-xs">แก้ไขเป็นบิล <Link className="underline print:no-underline" to={r.corrected_by.status === 'IN_SERVICE' ? `/sessions/${r.corrected_by.session_id}` : `/receipt/${r.corrected_by.order_id}`}>{r.corrected_by.receipt_no}</Link>{r.corrected_by.status === 'IN_SERVICE' ? ' (ค้างจ่าย)' : ''}</div>}
          </div>
        )}
        {r.corrects && (
          <div className="my-2 border border-dashed border-stone-500 p-1 text-center text-xs">
            <div>แก้ไขจากบิล <Link className="underline print:no-underline" to={`/receipt/${r.corrects.order_id}`}>{r.corrects.receipt_no}</Link></div>
            <div>{voidLine(r.corrects)}</div>
          </div>
        )}
        <div className="my-2 border-t border-dashed" />
        <div>ลูกค้า: {r.customer_name || '-'} {r.table_number ? `· โต๊ะ ${r.table_number}` : r.corrects ? '· บิลแก้ไข' : ''}</div>
        <div className="my-2 border-t border-dashed" />
        {r.lines.map((l) => (
          <div key={l.order_detail_id} className="flex justify-between gap-2">
            <span>{l.preset_name || l.service_name || l.product_name}{l.quantity > 1 && ` x${l.quantity}`}</span><span>{baht(l.subtotal)}</span>
          </div>
        ))}
        {isSale && (
          <div>
            <div>ซื้อแพ็กเกจ {r.package_sale?.voucher_name}</div>
            {r.package_sale && <div className="text-xs">{r.package_sale.service_name} {r.package_sale.total_uses} ครั้ง · ใช้ได้ถึง {date(r.package_sale.expired_at)}</div>}
          </div>
        )}
        <div className="my-2 border-t border-dashed" />
        <div className="flex justify-between"><span>รวม</span><span>{baht(r.total_amount)}</span></div>
        {r.promotions.map((p) => <div key={p.order_promo_id} className="flex justify-between"><span>{p.promo_name}</span><span>-{baht(p.discount_amount)}</span></div>)}
        {r.voucher_amount > 0 && <div className="flex justify-between"><span>{r.voucher_name}{r.voucher_treatments > 0 ? ' (ใช้ 1 ครั้ง)' : ''}</span><span>-{baht(r.voucher_amount)}</span></div>}
        <div className="flex justify-between text-base font-bold"><span>สุทธิ</span><span>{baht(r.net_amount)}</span></div>
        {r.payments?.length > 0
          ? r.payments.map((p) => <div key={p.payment_method} className="flex justify-between"><span>ชำระโดย {PAYMENT_LABEL[p.payment_method]}</span><span>{baht(p.amount)}</span></div>)
          : <div className="flex justify-between"><span>ชำระโดย</span><span>{paymentText(r)}</span></div>}
        {r.cash_received != null && <><div className="flex justify-between"><span>รับเงินสด</span><span>{baht(r.cash_received)}</span></div><div className="flex justify-between"><span>เงินทอน</span><span>{baht(r.change)}</span></div></>}
        {r.customer_voucher_id && <div className="mt-1 text-xs">แพ็กเกจคงเหลือ: {r.voucher_legacy ? (r.option_selected === 'C' ? `${Number(r.remaining_treatments)} ครั้ง` : baht(r.remaining_credit)) : `${Number(r.remaining_treatments)}/${r.total_uses} ครั้ง`}</div>}
        <div className="my-2 border-t border-dashed" />
        <div className="text-center text-xs">รับเงินโดย {r.cashier_name} · ขอบคุณที่ใช้บริการ</div>
      </div>
    </div>
  );
}
