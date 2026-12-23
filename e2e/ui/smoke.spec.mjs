// Smoke: every page of the staff web (per role) and the customer web (customer + anonymous) opens
// cleanly — guard empty, a visible heading (h1 or [role=heading]), no "undefined"/"NaN"/"[object Object]".
// Routes mirror web/src/App.jsx; customer pages mirror customer-web/*.html.
import { test, expect } from '../fixtures.mjs';
import { CUSTOMER_URL } from '../playwright.config.mjs';

const LEVEL = { staff: 1, manager: 2, admin: 3 };
const STAFF_ROUTES = [
  // [path, minimum role]; :customer / :session / :order are resolved from the database
  ['/tables', 'staff'], ['/sessions/:session', 'staff'], ['/customers', 'staff'], ['/customers/:customer', 'staff'],
  ['/appointments', 'staff'], ['/stock', 'staff'], ['/receive', 'staff'], ['/stock-qr', 'staff'], ['/orders', 'staff'], ['/my-work', 'staff'], ['/alerts', 'staff'],
  ['/receipt/:order', 'staff'], ['/admin/qr', 'staff'],
  ['/dashboard', 'manager'], ['/reports', 'manager'], ['/inventory-logs', 'manager'], ['/promotions', 'manager'],
  ['/purchase-orders', 'manager'],
  ['/admin/products', 'admin'], ['/admin/presets', 'admin'], ['/admin/services', 'admin'], ['/admin/vouchers', 'admin'],
  ['/admin/staff', 'admin'], ['/admin/tables', 'admin'], ['/admin/audit', 'admin'],
];
const CUSTOMER_PAGES = ['index', 'about', 'services', 'booking', 'booking-summary', 'store', 'gift-packages',
  'gift-voucher', 'line-oa', 'login', 'register', 'account'].map((p) => `/${p}.html`);

// Known bugs: `${who} ${path}` -> 'BUG-xx' (appended to the test title as a tag)
const KNOWN = {};
const title = (t) => (KNOWN[t] ? `${t} @${KNOWN[t]}` : t);

const BAD_TEXT = /\bundefined\b|\bNaN\b|\[object Object\]/;

async function settle(page) {
  await page.waitForLoadState('load');
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
}

async function expectCleanText(page) {
  const text = await page.locator('body').innerText();
  const hit = text.match(new RegExp(`.{0,40}(${BAD_TEXT.source}).{0,40}`));
  expect(hit?.[0] ?? null, 'page shows undefined / NaN / [object Object]').toBeNull();
}

async function expectPage(page) {
  await settle(page);
  await expect(page.locator('h1:visible, [role=heading]:visible').first(), 'visible h1 / [role=heading]').toBeVisible();
  await expectCleanText(page);
}

let ids;
async function resolveIds(db) {
  if (ids) return ids;
  const one = async (sql) => (await db.query(sql)).rows[0]?.id;
  ids = {
    customer: await one(`SELECT customer_id AS id FROM customers WHERE phone='0812345678'`),
    session: await one(`SELECT session_id AS id FROM service_sessions WHERE status='OPEN' ORDER BY session_id DESC LIMIT 1`),
    order: await one(`SELECT order_id AS id FROM orders WHERE status='COMPLETED' ORDER BY order_id DESC LIMIT 1`),
  };
  for (const [k, v] of Object.entries(ids)) if (!v) throw new Error(`smoke: no ${k} row in the database (run the seeds)`);
  return ids;
}
const fill = (route, v) => route.replace(/:(\w+)/, (_, k) => v[k]);

test.describe('staff web @staff', () => {
  for (const who of ['staff', 'manager', 'admin']) {
    test.describe(`as ${who}`, () => {
      test.use({ role: who });
      for (const [route, min] of STAFF_ROUTES) {
        const allowed = LEVEL[who] >= LEVEL[min];
        test(title(`${who} ${route}${allowed ? '' : ' is blocked'}`), async ({ page, db }) => {
          const url = fill(route, await resolveIds(db));
          await page.goto(url);
          await settle(page);
          if (allowed) {
            await expect(page).toHaveURL(new RegExp(`${url.replace(/[/]/g, '\\/')}$`));
            await expectPage(page);
          } else {
            // blocked = redirected to a safe page (/tables or /login), or the page is replaced in place by
            // the no-permission notice (web/src/App.jsx RequireStaff). Poll: auth hydration may redirect late.
            const notice = page.getByText('ไม่มีสิทธิ์เข้าหน้านี้');
            let outcome;
            await expect.poll(async () => {
              const path = new URL(page.url()).pathname;
              if (path === '/tables' || path === '/login') outcome = `redirect ${path}`;
              else if (path === url && await notice.isVisible()) outcome = 'notice';
              else outcome = `pending at ${path}`;
              return outcome;
            }, { message: 'blocked route must redirect to /tables or /login, or show the no-permission notice' })
              .toMatch(/^(redirect|notice)/);
            if (outcome === 'notice') {
              await expect(page).toHaveURL(new RegExp(`${url.replace(/[/]/g, '\\/')}$`));
              await expect(notice).toBeVisible();
              // the forbidden page itself must not render (it is the only source of an h1 inside Layout)
              await expect(page.locator('h1:visible'), 'forbidden page content rendered').toHaveCount(0);
              await expectCleanText(page);
            } else {
              await expectPage(page);
            }
          }
        });
      }
    });
  }

  test.describe('signed out', () => {
    for (const [route] of STAFF_ROUTES) {
      test(title(`anon ${route} -> /login`), async ({ page, db }) => {
        await page.goto(fill(route, await resolveIds(db)));
        await expect(page).toHaveURL(/\/login$/);
        await expectPage(page);
      });
    }
    for (const [route, lands] of [['/', /\/login$/], ['/login', /\/login$/], ['/register', new RegExp(`^${CUSTOMER_URL}/register\\.html$`)], ['/c/login', /\/c\/login$/], ['/c', /\/c\/login$/]]) {
      test(title(`anon legacy ${route}`), async ({ page }) => {
        await page.goto(route);
        await expect(page).toHaveURL(lands);
        await expectPage(page);
      });
    }
  });

  test.describe('legacy pages signed in', () => {
    test.describe('customer', () => {
      test.use({ role: 'customer' });
      test(title('customer legacy /c'), async ({ page }) => {
        await page.goto('/c');
        await expect(page).toHaveURL(/\/c$/);
        await expectPage(page);
      });
      test(title('customer legacy / -> /c'), async ({ page }) => {
        await page.goto('/');
        await expect(page).toHaveURL(/\/c$/);
        await expectPage(page);
      });
    });
    test.describe('staff', () => {
      test.use({ role: 'staff' });
      test(title('staff legacy / -> /tables'), async ({ page }) => {
        await page.goto('/');
        await expect(page).toHaveURL(/\/tables$/);
        await expectPage(page);
      });
    });
  });
});

test.describe('customer web @customer', () => {
  for (const who of ['anon', 'customer']) {
    test.describe(`as ${who}`, () => {
      test.use({ role: who === 'anon' ? undefined : who });
      for (const p of CUSTOMER_PAGES) {
        test(title(`${who} ${p}`), async ({ page }) => {
          const res = await page.goto(p);
          expect(res?.status(), `${p} HTTP status`).toBe(200);
          await expectPage(page);
        });
      }
    });
  }
});
