// UX walk (Task 10, final recheck): the 6 most frequent jobs, walked the way a real user does them, with a
// screenshot per step into e2e/results/ux/ and a click/screen count per job in e2e/results/ux/walk.json.
// It asserts nothing about bugs (those live in the tagged tests of the main suite) and is NOT part of
// `npx playwright test`. Run it on its own:   cd e2e && npx playwright test -c playwright.ux.config.mjs
import { defineConfig, devices } from '@playwright/test';
import base, { STAFF_URL, CUSTOMER_URL } from './playwright.config.mjs';

export default defineConfig({
  ...base,
  reporter: [['list']],
  use: { ...base.use, screenshot: 'off', trace: 'off' },
  projects: [
    { name: 'ux-customer-mobile', testMatch: ['ux/**/*.walk.mjs'], grep: /@customer/, use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, baseURL: CUSTOMER_URL } },
    { name: 'ux-staff-desktop', testMatch: ['ux/**/*.walk.mjs'], grep: /@staff/, use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 }, baseURL: STAFF_URL } },
  ],
});
