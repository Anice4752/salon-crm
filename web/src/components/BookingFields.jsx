import { Field } from './ui.jsx';

/** เลือกได้หลายบริการ: เลือกจากรายการทีละอย่าง แล้วขึ้นเป็นป้ายที่กดเอาออกได้ — value = [service_id] · keep = บริการเดิมของนัด (เลิกทำแล้วก็ยังแสดงชื่อ) */
export function ServicesField({ services, value, onChange, keep = [] }) {
  const name = (id) => services?.find((s) => s.service_id === id)?.service_name || `#${id}`;
  const list = services?.filter((s) => (s.is_active || keep.includes(s.service_id)) && !value.includes(s.service_id));
  return (
    <div>
      <Field label="บริการ" hint="เลือกได้หลายอย่าง">
        <select className="input" value="" onChange={(e) => e.target.value && onChange([...value, Number(e.target.value)])}>
          <option value="">{value.length ? '+ เพิ่มอีกบริการ' : '-'}</option>
          {list?.map((s) => <option key={s.service_id} value={s.service_id}>{s.service_name}</option>)}
        </select>
      </Field>
      {value.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="บริการที่เลือก">
          {value.map((id) => (
            <li key={id} className="flex items-center gap-1 rounded-full bg-brand-50 py-1 pl-3 pr-1 text-sm">{name(id)}
              <button type="button" className="flex h-7 w-7 items-center justify-center rounded-full text-stone-600 hover:bg-white" aria-label={`เอา ${name(id)} ออก`} onClick={() => onChange(value.filter((x) => x !== id))}>✕</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** gone = { staff_id, staff_name } ช่างเดิมที่ปิดบัญชีไปแล้ว (ให้เห็นว่ายังเป็นชื่อเขาอยู่ และเปลี่ยนได้) */
export const StaffField = ({ staff, gone, value, onChange }) => (
  <Field label="ช่าง"><select className="input" value={value} onChange={(e) => onChange(e.target.value)}><option value="">ไม่ระบุ</option>{gone && <option value={gone.staff_id}>{gone.staff_name} (ไม่อยู่แล้ว)</option>}{staff?.map((s) => <option key={s.staff_id} value={s.staff_id}>{s.staff_name}</option>)}</select></Field>
);

export const TableField = ({ tables, value, onChange }) => (
  <Field label="โต๊ะ" hint="ไม่บังคับ — โต๊ะต้องว่างช่วงเวลานี้"><select className="input" value={value} onChange={(e) => onChange(e.target.value)}><option value="">ยังไม่จัดโต๊ะ</option>{tables?.map((t) => <option key={t.table_number} value={t.table_number}>{t.display_name ? `${t.table_number} — ${t.display_name}` : t.table_number}</option>)}</select></Field>
);

export const NoteField = ({ value, onChange }) => (
  <Field label="โน้ตของนัด"><textarea className="input" rows={2} maxLength={500} value={value} onChange={(e) => onChange(e.target.value)} /></Field>
);
