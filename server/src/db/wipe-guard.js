// กันล้างฐานข้อมูลจริงโดยไม่ตั้งใจ: schema.sql ขึ้นต้นด้วย DROP SCHEMA … CASCADE
// ฐานในเครื่อง หรือฐานที่ยังไม่มีพนักงาน/ลูกค้า (ติดตั้งครั้งแรก) รันได้เลย
// ฐานบนเซิร์ฟเวอร์อื่น (เช่น Neon) ที่มีข้อมูลแล้ว ต้องใส่ --wipe เอง
const LOCAL = ['localhost', '127.0.0.1', '[::1]'];

function isLocal(databaseUrl) {
  const url = new URL(databaseUrl);
  return LOCAL.includes(url.hostname) && !url.searchParams.has('host');
}

async function hasPeople(pool) {
  const { rows: [t] } = await pool.query(`SELECT to_regclass('public.staff') IS NOT NULL AND to_regclass('public.customers') IS NOT NULL AS ok`);
  if (!t.ok) return false;
  const { rows: [r] } = await pool.query('SELECT EXISTS (SELECT 1 FROM staff) OR EXISTS (SELECT 1 FROM customers) AS some');
  return r.some;
}

/** หยุดโปรแกรม (exit 1) ถ้ากำลังจะล้างฐานข้อมูลที่ไม่ใช่ในเครื่องและมีข้อมูลอยู่ โดยไม่ได้ใส่ --wipe */
export async function stopIfWipingRealData(pool, databaseUrl, args = process.argv) {
  if (args.includes('--wipe') || isLocal(databaseUrl) || !(await hasPeople(pool))) return;
  console.error(`หยุดไว้ก่อน: ฐานข้อมูลที่ ${new URL(databaseUrl).hostname} มีข้อมูลอยู่แล้ว คำสั่งนี้จะลบทุกอย่างถาวร (ลูกค้า บิล สต๊อก ประวัติ)
ถ้าตั้งใจล้างจริง ให้สำรองข้อมูลก่อน แล้วเติม -- --wipe ท้ายคำสั่ง เช่น  npm run db:migrate -- --wipe`);
  await pool.end();
  process.exit(1);
}
