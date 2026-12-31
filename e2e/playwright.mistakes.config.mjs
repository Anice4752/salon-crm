// "คนใช้พลาด": กดซ้ำ กรอกผิด เปิดค้าง เปิดสองเครื่อง เน็ตหลุด — ดู docs/USER-MISTAKE-TEST.md
// รัน: npx playwright test -c playwright.mistakes.config.mjs   (ใช้ฐานข้อมูลในเครื่องเท่านั้น)
import { devices } from '@playwright/test';
import base, { STAFF_URL, CUSTOMER_URL, API_URL, STACK_SUFFIX } from './playwright.config.mjs';

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || '')) throw new Error('mistakes suite: DATABASE_URL must be a local database');
const phone = { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } };
export default {
  ...base,
  testDir: './mistakes',
  outputDir: `test-results-mistakes${STACK_SUFFIX}`,
  reporter: [['list']],
  projects: [
    { name: 'm-api', testMatch: ['api.spec.mjs'], use: { baseURL: API_URL } },
    { name: 'm-staff', testMatch: ['staff.spec.mjs'], use: { ...desktop, baseURL: STAFF_URL } },
    { name: 'm-staff-phone', testMatch: ['staff-phone.spec.mjs'], use: { ...phone, baseURL: STAFF_URL } },
    { name: 'm-customer', testMatch: ['customer.spec.mjs'], use: { ...phone, baseURL: CUSTOMER_URL } },
    { name: 'm-monkey', testMatch: ['monkey.spec.mjs'], use: { ...desktop, baseURL: STAFF_URL } },
  ],
};
