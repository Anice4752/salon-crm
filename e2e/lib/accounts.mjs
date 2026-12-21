// Test accounts (server/src/db/seed.js + e2e/scripts/seed-scenarios.mjs).
export const STAFF = Object.freeze({
  admin: { username: 'admin', password: 'admin1234' },
  manager: { username: 'manager', password: 'manager1234' },
  staff: { username: 'nan', password: 'staff1234' },
  staff2: { username: 'boss', password: 'staff1234' },
  left: { username: 'left1', password: 'staff1234' }, // resigned (is_active = false) -> login refused
});

export const CUSTOMER = Object.freeze({ phone: '0812345678', password: 'customer1234' });

let last = 0;
/**
 * A fresh Thai mobile number '099' + 7 digits: 6 from the clock (10 ms units, strictly increasing
 * within the process and across sequential runs for ~2.7 h) + 1 random digit.
 */
export function uniquePhone() {
  last = Math.max(last + 1, Math.floor(Date.now() / 10));
  const clock = String(last % 1_000_000).padStart(6, '0');
  return `099${clock}${Math.floor(Math.random() * 10)}`;
}
