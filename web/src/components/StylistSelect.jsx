import { api } from '../lib/api.js';
import { Field, useDialog, useToast } from './ui.jsx';

export const CHOOSE_STYLIST = 'เลือกช่างผู้รับผิดชอบก่อน';

/** ช่องเลือกช่าง — staff = GET /staff?active=1; ยังไม่เลือก = "— เลือกช่าง —" (ไม่เลือกคนแรกให้เงียบ ๆ) */
export function StylistSelect({ label = 'ช่างผู้รับผิดชอบ', hint, value, onChange, staff }) {
  return (
    <Field label={label} hint={hint}>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {!value && <option value="">— เลือกช่าง —</option>}
        {staff?.map((s) => <option key={s.staff_id} value={s.staff_id}>{s.staff_name}</option>)}
      </select>
    </Field>
  );
}

/** ถามช่างในกล่อง (นัดที่ไม่ระบุช่าง / แก้ช่างของรายการ) → staff_id หรือ null ถ้าไม่เลือก */
export function useAskStylist() {
  const { ask } = useDialog();
  const toast = useToast();
  return async ({ title, message, current, okText = 'บันทึก' }) => {
    let staff;
    try { staff = await api('/staff?active=1'); } catch (e) { toast(e.message, 'error'); return null; }
    const known = staff.some((s) => s.staff_id === current);
    const v = await ask({ title, message, label: 'ช่างผู้รับผิดชอบ', okText, defaultValue: known ? String(current) : '',
      options: [...(known ? [] : [{ value: '', label: '— เลือกช่าง —' }]), ...staff.map((s) => ({ value: s.staff_id, label: s.staff_name }))] });
    return v ? Number(v) : null;
  };
}
