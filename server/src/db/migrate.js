// รัน schema.sql (ล้างฐานข้อมูลแล้วสร้างใหม่ — ใช้กับ dev/test หรือติดตั้งครั้งแรกเท่านั้น; ดู wipe-guard.js)
import fs from 'node:fs/promises';
import { config } from '../config.js';
import { pool } from './pool.js';
import { stopIfWipingRealData } from './wipe-guard.js';

await stopIfWipingRealData(pool, config.databaseUrl);
const sql = await fs.readFile(new URL('./schema.sql', import.meta.url), 'utf8');
await pool.query(sql);
console.log('Schema applied');
await pool.end();
