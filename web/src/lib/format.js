export const baht = (n) => `฿${Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
export const qty = (n, unit) => `${Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 })} ${unit || ''}`.trim();
export const dateTime = (d) => (d ? new Date(d).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
export const date = (d) => (d ? new Date(d).toLocaleDateString('th-TH', { dateStyle: 'medium' }) : '-');
export const time = (d) => (d ? new Date(d).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '-');
export const today = () => new Date().toLocaleDateString('sv-SE');
export const minutes = (m) => (m >= 60 ? `${Math.floor(m / 60)} ชม. ${m % 60} นาที` : `${m} นาที`);
export const PAYMENT_LABEL = { CASH: 'เงินสด', TRANSFER: 'โอนเงิน', PROMPTPAY: 'PromptPay QR', VOUCHER: 'Voucher', SPLIT: 'แบ่งจ่าย' };
export const ROLE_LABEL = { admin: 'ผู้ดูแลระบบ', manager: 'ผู้จัดการ', staff: 'พนักงาน' };
