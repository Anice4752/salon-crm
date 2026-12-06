// ตรรกะปฏิทินรายเดือน: ใช้ UTC ล้วนเพื่อเลี่ยงปัญหาเขตเวลา วันที่เป็นสตริง YYYY-MM-DD
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

function gridBounds(year, month) {
  const first = Date.UTC(year, month, 1);
  const last = Date.UTC(year, month + 1, 0);
  const start = first - new Date(first).getUTCDay() * DAY;
  const end = last + (6 - new Date(last).getUTCDay()) * DAY;
  return { start, end };
}

export function monthGrid(year, month) {
  const { start, end } = gridBounds(year, month);
  const rows = [];
  for (let t = start; t <= end; t += 7 * DAY) {
    rows.push(Array.from({ length: 7 }, (_, i) => {
      const d = new Date(t + i * DAY);
      return { date: iso(t + i * DAY), inMonth: d.getUTCMonth() === month && d.getUTCFullYear() === year };
    }));
  }
  return rows;
}

export function monthRange(year, month) {
  const { start, end } = gridBounds(year, month);
  return { from: iso(start), to: iso(end + DAY) };
}

export function shiftMonth(year, month, delta) {
  const d = new Date(Date.UTC(year, month + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}
