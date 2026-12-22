import { useMemo } from 'react';
import { groupByDay, isOn, monthGrid, shiftMonth, visibleChips } from '../lib/calendar.js';
import { time, today } from '../lib/format.js';

const DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const DOW_FULL = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const CHIP = { PENDING: 'bg-amber-100 text-amber-800', CONFIRMED: 'bg-sky-100 text-sky-800', IN_SERVICE: 'bg-brand-100 text-brand-700', DONE: 'bg-emerald-100 text-emerald-700', CANCELLED: 'bg-stone-100 text-stone-600 line-through', NO_SHOW: 'bg-stone-100 text-stone-600 line-through' };

export default function MonthCalendar({ year, month, appointments, selected, onSelect, onMonthChange }) {
  const grid = useMemo(() => monthGrid(year, month), [year, month]);
  const byDay = useMemo(() => groupByDay(appointments || []), [appointments]);
  const now = today();
  const title = new Date(Date.UTC(year, month, 1)).toLocaleDateString('th-TH', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const go = (delta) => { const m = shiftMonth(year, month, delta); onMonthChange(m.year, m.month); };

  return (
    <div className="card mb-4 p-3">
      <div className="mb-2 flex items-center gap-2">
        <button className="btn-secondary !px-3 !py-1.5" onClick={() => go(-1)} aria-label="เดือนก่อนหน้า">‹</button>
        <button className="btn-secondary !px-3 !py-1.5" onClick={() => go(1)} aria-label="เดือนถัดไป">›</button>
        <button className="btn-secondary !px-3 !py-1.5" onClick={() => { const [y, m] = now.split('-').map(Number); onMonthChange(y, m - 1); onSelect(now); }}>วันนี้</button>
        <h2 className="ml-2 text-lg font-semibold">{title}</h2>
      </div>
      <div className="sm:overflow-x-auto">
        <div className="sm:min-w-[640px]">
          <div className="grid grid-cols-7 border-b border-line text-center text-xs text-stone-500" aria-hidden="true">
            {DOW.map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          {grid.map((row, i) => (
            <div key={i} className="grid grid-cols-7">
              {row.map(({ date: d, inMonth }) => {
                const dayAppts = byDay[d] || [];
                const active = dayAppts.filter(isOn).length;
                const { shown, more } = visibleChips(dayAppts, 3);
                return (
                  <button key={d} type="button" onClick={() => onSelect(d)} aria-pressed={d === selected}
                    aria-current={d === now ? 'date' : undefined}
                    aria-label={`วัน${DOW_FULL[new Date(`${d}T00:00:00Z`).getUTCDay()]}ที่ ${Number(d.slice(8))} ${new Date(`${d}T00:00:00Z`).toLocaleDateString('th-TH', { month: 'long', year: 'numeric', timeZone: 'UTC' })}${d === now ? ' (วันนี้)' : ''}${active ? ` มี ${active} นัด` : ' ไม่มีนัด'}`}
                    className={`flex min-h-14 flex-col items-center border-b border-r border-line p-1 text-left hover:bg-stone-50 sm:min-h-24 sm:items-stretch ${inMonth ? '' : 'bg-stone-50/60 text-stone-500'} ${d === selected ? 'ring-2 ring-inset ring-brand-500' : ''}`}>
                    <span className={`inline-block h-6 w-6 rounded-full text-center text-sm leading-6 ${d === now ? 'bg-brand-600 text-white' : ''}`}>{Number(d.slice(8))}</span>
                    {active > 0 && <span className={`mt-1 rounded-full bg-brand-100 px-1.5 text-[11px] font-semibold text-brand-700 sm:hidden ${inMonth ? '' : 'opacity-50'}`}>{active}</span>}
                    <span className="mt-1 hidden space-y-0.5 sm:block">
                      {shown.map((a) => (
                        <span key={a.appointment_id} className={`block truncate rounded px-1 text-xs ${CHIP[a.status]} ${inMonth ? '' : 'opacity-50'}`}>{time(a.appointment_time)} {a.customer_name}</span>
                      ))}
                      {more > 0 && <span className="block px-1 text-xs text-stone-500">+{more} นัด</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 text-xs text-stone-600 sm:hidden">ตัวเลขใต้วันที่ = จำนวนนัด แตะวันเพื่อดูรายละเอียดด้านล่าง</p>
    </div>
  );
}
