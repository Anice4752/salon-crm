import pg from 'pg';
import { config } from '../config.js';

// NUMERIC -> JS number (ปริมาณ ml/g และราคามีทศนิยม 2 ตำแหน่ง ปลอดภัยพอสำหรับ Number)
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
// DATE -> 'YYYY-MM-DD' (กันวันเกิดเลื่อนเพราะ timezone)
pg.types.setTypeParser(1082, (v) => v);
// COUNT(*) bigint -> number
pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));

/** ผสม -c TimeZone เข้ากับ options ที่ติดมากับ connection string (เช่น Neon endpoint=...) ไม่ให้ตัวใดทับกัน */
export function withTimeZone(connectionString, tz = config.timezone) {
  const url = new URL(connectionString);
  const existing = (url.searchParams.get('options') || '').trim();
  const options = `${existing} -c TimeZone=${tz}`.trim();
  url.searchParams.set('options', options);
  return { connectionString: url.toString(), options };
}

export function createPool(rawConnectionString) {
  const { connectionString, options } = withTimeZone(rawConnectionString);
  const pool = new pg.Pool({
    connectionString,
    ssl: /sslmode=require|neon\.tech/.test(connectionString) ? { rejectUnauthorized: false } : undefined,
    max: 10,
    // ตั้งเวลาไทยตั้งแต่เริ่ม connection (startup option) ไม่ต้องยิง SET TIME ZONE ซ้อนกับ query แรก
    options,
  });
  return pool;
}

export const pool = createPool(config.databaseUrl);

export const query = (text, params) => pool.query(text, params);

/** รันฟังก์ชันใน Transaction เดียว (BEGIN … COMMIT) ถ้าพังจะ ROLLBACK ทั้งหมด */
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
