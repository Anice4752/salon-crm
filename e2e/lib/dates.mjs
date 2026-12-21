// Bangkok-time helpers for tests. Never hard-code dates in tests: ask these for a bookable slot.
// Shop hours come from env SHOP_HOURS (same format as server/src/config.js), default
// "0=13:00-20:00;1-6=10:00-20:00" (0 = Sunday). Bookable start times are 30-minute steps from
// opening (same as customer-web/booking-rules.js slotsFor) and the service must end by closing.
//
// Representation: a "wall Date" is a Date whose UTC fields (getUTCHours(), toISOString(), ...)
// read as Bangkok wall-clock time. bangkokNow() returns one; `from` accepts one. This keeps
// every result independent of the machine's timezone.

const OFFSET_MS = 7 * 60 * 60 * 1000; // Asia/Bangkok, no DST
const STEP_MIN = 30;
const LEAD_MIN = 60;
const DEFAULT_HOURS = '0=13:00-20:00;1-6=10:00-20:00';

const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const pad = (n) => String(n).padStart(2, '0');
const toHHMM = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

/** "0=13:00-20:00;1-6=10:00-20:00" -> [{open,close}|null x7] (0 = Sunday; unlisted = closed) */
export function parseShopHours(text) {
  const days = Array(7).fill(null);
  for (const part of String(text).split(';').map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d)(?:-(\d))?=(\d{2}:\d{2})-(\d{2}:\d{2})$/);
    if (!m) throw new Error(`SHOP_HOURS invalid: "${part}"`);
    for (let d = Number(m[1]); d <= Number(m[2] ?? m[1]) && d < 7; d++) days[d] = { open: m[3], close: m[4] };
  }
  return days;
}

const shopHours = () => parseShopHours(process.env.SHOP_HOURS || DEFAULT_HOURS);

/** Current time as a wall Date (UTC fields = Bangkok wall clock). */
export function bangkokNow() {
  return new Date(Date.now() + OFFSET_MS);
}

/** Today's date in Bangkok, 'YYYY-MM-DD'. */
export function bangkokToday() {
  return bangkokNow().toISOString().slice(0, 10);
}

/**
 * from -> wall Date. Accepts a wall Date, a string with offset/Z (a real instant, converted to
 * Bangkok), or a string without offset ('YYYY-MM-DDTHH:MM', already Bangkok wall time).
 */
function toWall(from) {
  if (from === undefined || from === null) return bangkokNow();
  if (from instanceof Date) return new Date(from.getTime());
  const s = String(from);
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(s)) return new Date(Date.parse(s) + OFFSET_MS);
  const m = s.match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!m) throw new Error(`dates: cannot parse from="${s}"`);
  return new Date(`${m[1]}T${m[2] ?? '00'}:${m[3] ?? '00'}:00Z`);
}

/** Days starting at the wall date of `wall`: yields { date, dow, earliest } (earliest start minute; only limited on day 0). */
function* days(wall, maxDays = 60) {
  const base = Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate());
  const nowMin = wall.getUTCHours() * 60 + wall.getUTCMinutes() + (wall.getUTCSeconds() > 0 ? 1 : 0);
  for (let i = 0; i < maxDays; i++) {
    const d = new Date(base + i * 86400000);
    yield { date: d.toISOString().slice(0, 10), dow: d.getUTCDay(), earliest: i === 0 ? nowMin + LEAD_MIN : -Infinity };
  }
}

function check(minutes, weekday) {
  if (!Number.isFinite(minutes) || minutes <= 0) throw new Error('dates: minutes must be a positive number');
  if (weekday !== undefined && !(Number.isInteger(weekday) && weekday >= 0 && weekday <= 6)) throw new Error('dates: weekday must be 0-6');
}

/**
 * First bookable slot at least 1 hour after now (or `from`), on an open day, on a 30-minute step
 * from opening, where start + minutes <= closing. Optional weekday (0 = Sunday) restricts the day.
 * @returns {{date: string, time: string}} date 'YYYY-MM-DD', time 'HH:MM' (Bangkok)
 */
export function nextOpenSlot({ minutes, from, weekday } = {}) {
  check(minutes, weekday);
  const hours = shopHours();
  for (const day of days(toWall(from))) {
    const h = hours[day.dow];
    if (!h || (weekday !== undefined && day.dow !== weekday)) continue;
    const open = toMin(h.open), close = toMin(h.close);
    for (let m = open; m + minutes <= close; m += STEP_MIN) {
      if (m >= day.earliest) return { date: day.date, time: toHHMM(m) };
    }
  }
  throw new Error(`dates: no open slot for ${minutes} min within 60 days`);
}

/**
 * Slot that ends exactly at closing time (start = close - minutes) on the first open day (optionally
 * the given weekday) where that start is at least 1 hour after now (or `from`).
 * @returns {{date: string, time: string}}
 */
export function closingSlot({ minutes, weekday, from } = {}) {
  check(minutes, weekday);
  const hours = shopHours();
  for (const day of days(toWall(from))) {
    const h = hours[day.dow];
    if (!h || (weekday !== undefined && day.dow !== weekday)) continue;
    const start = toMin(h.close) - minutes;
    if (start >= toMin(h.open) && start >= day.earliest) return { date: day.date, time: toHHMM(start) };
  }
  throw new Error(`dates: no closing slot for ${minutes} min within 60 days`);
}
