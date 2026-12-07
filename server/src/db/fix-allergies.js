// ล้างคำตอบ "ไม่แพ้" (เช่น ไม่มี / None) ที่บันทึกไว้ก่อนมี normalizeAllergies — รันซ้ำได้
// ใช้: node src/db/fix-allergies.js
import { pool, withTransaction } from './pool.js';
import { normalizeAllergies } from '../lib/allergy.js';
import { audit } from '../lib/audit.js';

const changed = await withTransaction(async (db) => {
  const { rows } = await db.query('SELECT customer_id, allergies FROM customers WHERE allergies IS NOT NULL ORDER BY customer_id FOR UPDATE');
  const out = [];
  for (const r of rows) {
    const next = normalizeAllergies(r.allergies);
    if (next === r.allergies) continue;
    await db.query('UPDATE customers SET allergies=$1 WHERE customer_id=$2', [next, r.customer_id]);
    await audit(db, { action: 'NORMALIZE_ALLERGIES', targetType: 'customers', targetId: r.customer_id,
      oldValue: { allergies: r.allergies }, newValue: { allergies: next } });
    out.push(`${r.customer_id}: ${JSON.stringify(r.allergies)} → ${JSON.stringify(next)}`);
  }
  return out;
});
console.log(changed.length ? changed.join('\n') : 'ไม่มีรายการที่ต้องแก้');
await pool.end();
