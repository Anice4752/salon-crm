export const baht = (n) => `฿${Number(n || 0).toLocaleString('th-TH', { maximumFractionDigits: 2 })}`;
export const qty = (n, unit) => `${Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 })} ${unit || ''}`.trim();
export const dateTime = (d) => (d ? new Date(d).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
export const date = (d) => (d ? new Date(d).toLocaleDateString('th-TH', { dateStyle: 'medium' }) : '-');
export const minutes = (m) => (m >= 60 ? `${Math.floor(m / 60)} ชม. ${m % 60} นาที` : `${m} นาที`);
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const PAYMENT_LABEL = { CASH: 'เงินสด', TRANSFER: 'โอนเงิน', PROMPTPAY: 'PromptPay', VOUCHER: 'Voucher' };
