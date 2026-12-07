// รันไฟล์ migration ทีละไฟล์กับฐานข้อมูลที่ใช้อยู่ (ไม่ล้างข้อมูลเหมือน db:reset)
// ใช้: node src/db/apply-migration.js src/db/migrations/<ไฟล์>.sql
import fs from 'node:fs/promises';
import { pool } from './pool.js';

const file = process.argv[2];
if (!file) {
  console.error('ระบุไฟล์ migration ด้วย');
  process.exit(1);
}
await pool.query(await fs.readFile(file, 'utf8'));
console.log(`Applied ${file}`);
await pool.end();
