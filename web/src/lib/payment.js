// เช็คบิล: แบ่งจ่ายสองวิธี และเงินทอน
import { baht, PAYMENT_LABEL } from './format.js';

const r2 = (n) => Math.round(Number(n) * 100) / 100;

/** แบ่งจ่าย: ใส่ยอดของวิธีแรก วิธีที่สองจ่ายส่วนที่เหลือ → { payments } หรือ { error } */
export function splitPayments(net, { first, second, amount }) {
  if (first === second) return { error: 'เลือกวิธีชำระให้ต่างกัน' };
  const a = r2(amount || 0);
  if (!(a > 0)) return { error: `ใส่ยอดที่จ่ายด้วย${PAYMENT_LABEL[first]}` };
  if (a >= net) return { error: `ยอด${PAYMENT_LABEL[first]}ต้องน้อยกว่า ${baht(net)} (ถ้าจ่ายวิธีเดียว ไม่ต้องแบ่งจ่าย)` };
  return { payments: [{ method: first, amount: a }, { method: second, amount: r2(net - a) }] };
}

/** เงินสดที่ต้องรับ กับที่รับมา → { received, change } / { received, short } / {} = ไม่ได้จด */
export function cashStatus(due, received) {
  if (received === '' || received == null) return {};
  const got = r2(received);
  return got >= due ? { received: got, change: r2(got - due) } : { received: got, short: r2(due - got) };
}

/** ส่วนการจ่ายเงินที่ส่งให้เซิร์ฟเวอร์ (net = ยอดสุทธิ) */
export function paymentBody(net, { method, split, received }) {
  if (!(net > 0)) return { payment_method: 'VOUCHER' };
  const parts = method === 'SPLIT' ? splitPayments(net, split).payments : null;
  const cash = parts ? parts.find((p) => p.method === 'CASH')?.amount : method === 'CASH' ? net : 0;
  const got = cash ? cashStatus(cash, received).received : undefined;
  return { ...(parts ? { payments: parts } : { payment_method: method }), ...(got != null ? { cash_received: got } : {}) };
}

/** วิธีจ่ายของบิล เช่น "เงินสด ฿300 + โอนเงิน ฿700" */
export const paymentText = ({ payment_method: m, payments }) => (m === 'SPLIT' && payments?.length
  ? payments.map((p) => `${PAYMENT_LABEL[p.payment_method] || p.payment_method} ${baht(p.amount)}`).join(' + ')
  : PAYMENT_LABEL[m] || m);
