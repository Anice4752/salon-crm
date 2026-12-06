import { useMemo } from 'react';
import { groupByDay, monthGrid, shiftMonth, visibleChips } from '../lib/calendar.js';
import { time, today } from '../lib/format.js';

const DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const CHIP = { PENDING: 'bg-amber-100 text-amber-800', CONFIRMED: 'bg-sky-100 text-sky-800', IN_SERVICE: 'bg-brand-100 text-brand-700', DONE: 'bg-emerald-100 text-emerald-700', CANCELLED: 'bg-stone-100 text-stone-400 line-through' };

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
      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-7 border-b border-line text-center text-xs text-stone-500">
            {DOW.map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          {grid.map((row, i) => (
            <div key={i} className="grid grid-cols-7">
              {row.map(({ date: d, inMonth }) => {
                const { shown, more } = visibleChips(byDay[d] || [], 3);
                return (
                  <button key={d} type="button" onClick={() => onSelect(d)}
                    className={`min-h-24 border-b border-r border-line p-1 text-left align-top hover:bg-stone-50 ${inMonth ? '' : 'bg-stone-50/60 text-stone-300'} ${d === selected ? 'ring-2 ring-inset ring-brand-500' : ''}`}>
                    <span className={`inline-block h-6 w-6 rounded-full text-center text-sm leading-6 ${d === now ? 'bg-brand-600 text-white' : ''}`}>{Number(d.slice(8))}</span>
                    <div className="mt-1 space-y-0.5">
                      {shown.map((a) => (
                        <div key={a.appointment_id} className={`truncate rounded px-1 text-xs ${CHIP[a.status]} ${inMonth ? '' : 'opacity-50'}`}>{time(a.appointment_time)} {a.customer_name}</div>
                      ))}
                      {more > 0 && <div className="px-1 text-xs text-stone-500">+{more} นัด</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
