// รัน schema.sql (ล้างฐานข้อมูลแล้วสร้างใหม่ — ใช้กับ dev/test เท่านั้น)
import fs from 'node:fs/promises';
import { pool } from './pool.js';

const sql = await fs.readFile(new URL('./schema.sql', import.meta.url), 'utf8');
await pool.query(sql);
console.log('Schema applied');
await pool.end();
