import pg from 'pg';
import { config } from '../config.js';

// NUMERIC -> JS number (ปริมาณ ml/g และราคามีทศนิยม 2 ตำแหน่ง ปลอดภัยพอสำหรับ Number)
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
// DATE -> 'YYYY-MM-DD' (กันวันเกิดเลื่อนเพราะ timezone)
pg.types.setTypeParser(1082, (v) => v);
// COUNT(*) bigint -> number
pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  ssl: /sslmode=require|neon\.tech/.test(config.databaseUrl) ? { rejectUnauthorized: false } : undefined,
  max: 10,
});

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
