// สำรวจจุดที่ชุดเทสหลักไม่ครอบคลุม (31 ธ.ค. 2026): จดสิ่งที่เห็น ไม่ตัดสินผ่าน/ตก · npx playwright test -c playwright.probe.config.mjs
import { devices } from '@playwright/test';
import base, { STAFF_URL } from './playwright.config.mjs';
export default { ...base, timeout: 300_000, reporter: 'list', outputDir: 'test-results-probe',
  projects: [{ name: 'probe', testMatch: ['probe/**/*.spec.mjs'], use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 }, baseURL: STAFF_URL } }] };
