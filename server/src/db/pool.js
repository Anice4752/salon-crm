import pg from 'pg';
import { config } from '../config.js';

// NUMERIC -> JS number (ปริมาณ ml/g และราคามีทศนิยม 2 ตำแหน่ง ปลอดภัยพอสำหรับ Number)
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
// DATE -> 'YYYY-MM-DD' (กันวันเกิดเลื่อนเพราะ timezone)
pg.types.setTypeParser(1082, (v) => v);
// COUNT(*) bigint -> number
pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));

export function createPool(connectionString) {
  const pool = new pg.Pool({
    connectionString,
    ssl: /sslmode=require|neon\.tech/.test(connectionString) ? { rejectUnauthorized: false } : undefined,
    max: 10,
  });
  // ตั้งเวลาไทยทุก connection เอง ไม่พึ่งค่า ALTER DATABASE ที่ connection เก่าใน pooler อาจยังไม่ได้รับ
  pool.on('connect', (client) => { client.query(`SET TIME ZONE '${config.timezone}'`).catch((e) => console.error('SET TIME ZONE failed:', e.message)); });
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
