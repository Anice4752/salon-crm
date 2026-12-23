// Playwright harness for the final recheck. Run from e2e/: npx playwright test [file]
// Tests tagged @staff run in the staff-* projects (staff web, port 5173), @customer in the customer-*
// projects (customer web, port 5174); files under api/ run in the browserless `api` project.
import { defineConfig, devices } from '@playwright/test';

// E2E_STACK=1,2,…: run several copies of the suite side by side, each with its own ports, logins and result folder.
// Give every copy its own DATABASE_URL (the tests share state); see e2e/scripts/run-local.sh.
const STACK = Number(process.env.E2E_STACK || 0);
const port = (base) => base + STACK * 10;
export const STACK_SUFFIX = STACK ? `-${STACK}` : '';
export const STAFF_URL = `http://localhost:${port(5173)}`;
export const CUSTOMER_URL = `http://localhost:${port(5174)}`;
export const API_URL = `http://localhost:${port(4000)}`;

// Hard constraint: the API under test must never talk to LINE or Cloudinary.
// dotenv (server/src/config.js -> 'dotenv/config') never overrides variables that already exist in
// process.env, so these blanks win over server/.env. global-setup.mjs re-checks this every run.
export const API_ENV = { LINE_CHANNEL_ACCESS_TOKEN: '', CLOUDINARY_URL: '', PORT: String(port(4000)), CORS_ORIGINS: `${STAFF_URL},${CUSTOMER_URL}` };

const ui = ['ui/**/*.spec.mjs'];

export default defineConfig({
  testDir: '.',
  outputDir: `test-results${STACK_SUFFIX}`,
  globalSetup: './global-setup.mjs',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: `playwright-report${STACK_SUFFIX}` }]],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
  },
  projects: [
    { name: 'staff-desktop', testMatch: ui, grep: /@staff/, use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 }, baseURL: STAFF_URL } },
    { name: 'staff-tablet', testMatch: ui, grep: /@staff/, use: { ...devices['iPad (gen 7) landscape'], browserName: 'chromium', baseURL: STAFF_URL } },
    { name: 'customer-mobile', testMatch: ui, grep: /@customer/, use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, baseURL: CUSTOMER_URL } },
    { name: 'customer-desktop', testMatch: ui, grep: /@customer/, use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 }, baseURL: CUSTOMER_URL } },
    { name: 'api', testMatch: ['api/**/*.spec.mjs'], use: { baseURL: API_URL } },
  ],
  webServer: [
    {
      // NODE_ENV deliberately left unset (realistic: login rate limiter on)
      command: 'node src/index.js',
      cwd: '../server',
      env: API_ENV,
      url: `${API_URL}/api/health`,
      reuseExistingServer: false, // never reuse: an already-running API may carry real LINE/Cloudinary keys
      timeout: 60_000,
      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      // a stopped run leaves its Vite lock file behind and can block the next run; --strictPort already catches a real second copy
      command: `npm --prefix web run dev -- --port ${port(5173)} --strictPort --bypass-lock`,
      cwd: '..',
      // legacy /register forwards to the customer web; without this it defaults to the production Vercel site
      env: { VITE_CUSTOMER_WEB_URL: CUSTOMER_URL, DEV_API_PORT: String(port(4000)), ...(STACK ? { DEV_CACHE_DIR: `node_modules/.vite${STACK_SUFFIX}` } : {}) },
      url: STAFF_URL,
      reuseExistingServer: false, // a dev server started by hand would lack VITE_CUSTOMER_WEB_URL
      timeout: 60_000,
    },
    {
      command: 'node customer-web/dev-server.mjs',
      cwd: '..',
      env: { CUSTOMER_WEB_PORT: String(port(5174)), DEV_API_PORT: String(port(4000)) },
      url: `${CUSTOMER_URL}/index.html`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
