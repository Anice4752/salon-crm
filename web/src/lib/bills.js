// แก้ไขบิล: เลขที่บิล และบรรทัดบอกว่าใครถอยบิล เมื่อไร เพราะอะไร
import { dateTime } from './format.js';

/** เลขที่บิลแบบใบเสร็จ เช่น R000123 */
export const receiptNo = (id) => `R${String(id).padStart(6, '0')}`;

/** "ถอยโดย สมชาย · 9 ธ.ค. 2569 10:00 · เหตุผล: คิดราคาผิด" */
export const voidLine = ({ voided_by_name, voided_at, void_reason }) =>
  `ถอยโดย ${voided_by_name || '-'} · ${dateTime(voided_at)} · เหตุผล: ${void_reason || '-'}`;
