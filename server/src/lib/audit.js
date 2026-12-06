/** บันทึก audit_logs (ตาราง append-only) */
export async function audit(db, { staffId, action, targetType, targetId, oldValue, newValue, ip }) {
  await db.query(
    `INSERT INTO audit_logs (staff_id, action, target_type, target_id, old_value, new_value, ip_address)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [staffId ?? null, action, targetType ?? null, targetId ?? null,
      oldValue ? JSON.stringify(oldValue) : null, newValue ? JSON.stringify(newValue) : null, ip ?? null],
  );
}
