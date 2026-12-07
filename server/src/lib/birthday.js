// วันเกิดลูกค้า (เวลาไทย) — ใช้แจ้ง "วันเกิดวันนี้" / "เดือนเกิด" ให้ร้านทำโปรโมชันเอง (ระบบไม่ลดราคาหรือส่งข้อความเอง)

const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** วันที่วันนี้ของไทยเป็น 'YYYY-MM-DD' (เซิร์ฟเวอร์อาจตั้งเวลาเป็น UTC) */
export function todayInBangkok(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** dob, today: 'YYYY-MM-DD' — คนเกิด 29 ก.พ. ปีที่ไม่มีวันนั้นนับเป็น 28 ก.พ.; "สัปดาห์นี้" = วันนี้ถึงอีก 6 วัน (ในเดือนเดียวกัน) */
export function birthdayFlags(dob, today) {
  if (!dob) return { birthday_month: false, birthday_today: false, birthday_this_week: false, birthday_day: null, birthday_in_days: null };
  const [ty, tm, td] = today.split('-').map(Number);
  const [, m, d] = String(dob).slice(0, 10).split('-').map(Number);
  const day = m === 2 && d === 29 && !isLeap(ty) ? 28 : d;
  const month = m === tm;
  const until = day - td;
  // birthday_in_days: อีกกี่วันถึงวันเกิด (เฉพาะเดือนนี้ที่ยังไม่ผ่าน) ไม่งั้น null
  return { birthday_month: month, birthday_today: month && until === 0, birthday_this_week: month && until >= 0 && until <= 6, birthday_day: day, birthday_in_days: month && until >= 0 ? until : null };
}

/** ใส่ธง birthday_today / birthday_month ให้แถวที่มี dob (ใช้กับโต๊ะ, Session, โปรไฟล์) */
export function withBirthday(row, today = todayInBangkok()) {
  const f = birthdayFlags(row.dob, today);
  return { ...row, birthday_today: f.birthday_today, birthday_month: f.birthday_month };
}

/** ลูกค้าที่เกิดเดือนนี้ เรียงตามวัน (ไม่ส่งปีเกิดออกไป) */
export async function birthdaysThisMonth(db, today = todayInBangkok()) {
  const { rows } = await db.query(
    `SELECT customer_id, customer_name, phone, dob FROM customers
      WHERE dob IS NOT NULL AND EXTRACT(MONTH FROM dob) = $1`, [Number(today.slice(5, 7))]);
  return rows
    .map(({ dob, ...c }) => ({ ...c, ...birthdayFlags(dob, today) }))
    .sort((a, b) => a.birthday_day - b.birthday_day || a.customer_name.localeCompare(b.customer_name, 'th'));
}
