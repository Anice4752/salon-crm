// Helpers shared by the manager/admin specs (e2e/ui/manager/*.spec.mjs). Spec files must not import each
// other, so anything two specs need lives here. Front-desk helpers are re-used, not copied.
import { expect } from '@playwright/test';
import { ensureStock, pickFreeTable, r2, setStock } from '../frontdesk/helpers.mjs';

export { NAME_PREFIX, baht, openTableFromUi, qtyText, r2, stockOf, setStock, ensureStock, ensureProduct, pickFreeTable, newCustomer, pageAs, roleCtx, cleanSession, reapTestSessions } from '../frontdesk/helpers.mjs';

export const receiptNo = (id) => `R${String(id).padStart(6, '0')}`;
export const PRESET_WASH = 'สระไดร์';
export const PRESET_TREAT = 'ทรีทเม้นท์บำรุง';
export const PACKAGE = 'แพ็กเกจทรีทเม้นท์ 5 ครั้ง';
export const SVC_HAIRCUT = 4;

/** Bangkok-local "today" as SQL (orders.order_date is a TIMESTAMP written in Asia/Bangkok). */
export const TODAY_SQL = "(NOW() AT TIME ZONE 'Asia/Bangkok')::date";

export async function presetByName(db, name) {
  const { rows: [p] } = await db.query('SELECT preset_id, service_id, preset_name FROM presets WHERE preset_name=$1', [name]);
  if (!p) throw new Error(`preset "${name}" not found in the seed data`);
  const { rows: items } = await db.query(
    `SELECT pi.product_id, pi.quantity_used::float AS quantity_used, pr.product_name, pr.unit FROM preset_items pi JOIN products pr USING (product_id)
      WHERE pi.preset_id=$1 ORDER BY pi.product_id`, [p.preset_id]);
  return { ...p, items };
}

/** Make sure every product a preset uses has plenty of stock (seed data leaves some at 0). */
export async function stockUpPreset(api, db, preset, atLeast = 60) {
  for (const i of preset.items) await ensureStock(api, db, i.product_id, atLeast);
}

/**
 * Build a paid bill through the API (open session -> lines -> checkout), as a manager would see it in the
 * bill list afterwards. lines: [{ preset: id } | { service: id } | { product: id, quantity }].
 * Returns { sessionId, orderId, receipt }.
 */
export async function makeBill(manager, db, { customerId, lines, voucherId = null, promoId = null, method = 'CASH', avoid = [] }) {
  const table = await pickFreeTable(db, { avoid });
  const opened = await manager.post('/api/sessions', { data: { table_number: table, customer_id: customerId } });
  expect(opened.status(), await opened.text()).toBe(201);
  const sessionId = (await opened.json()).session_id;
  for (const l of lines) {
    const res = l.preset != null ? await manager.post(`/api/sessions/${sessionId}/presets`, { data: { preset_id: l.preset } })
      : l.service != null ? await manager.post(`/api/sessions/${sessionId}/services`, { data: { service_id: l.service } })
        : await manager.post(`/api/sessions/${sessionId}/products`, { data: { product_id: l.product, quantity: l.quantity ?? 1 } });
    expect(res.status(), await res.text()).toBe(201);
  }
  const paid = await manager.post(`/api/sessions/${sessionId}/checkout`, { data: { customer_voucher_id: voucherId, promo_id: promoId, payment_method: method } });
  expect(paid.status(), await paid.text()).toBe(200);
  const receipt = await paid.json();
  return { sessionId, orderId: receipt.order_id, receipt };
}

/** The whole stock table as { product_id: current_stock } */
export async function allStock(db) {
  const { rows } = await db.query('SELECT product_id, current_stock FROM products ORDER BY product_id');
  return Object.fromEntries(rows.map((r) => [r.product_id, Number(r.current_stock)]));
}

/** Sum / count of today's (Bangkok) completed bills, computed from orders - never from the app. */
export async function salesToday(db) {
  const { rows: [r] } = await db.query(
    `SELECT COALESCE(SUM(net_amount),0)::float AS net, COALESCE(SUM(total_amount),0)::float AS total, COUNT(*)::int AS bills
       FROM orders WHERE status='COMPLETED' AND order_date::date = ${TODAY_SQL}`);
  return r;
}

/** Row of the bill list for one order (first cell link is the receipt number). */
export const orderRow = (page, orderId) =>
  page.locator('tr', { has: page.locator(`td:first-child > a:text-is("${receiptNo(orderId)}")`) });

/** Fill the "ask" dialog (reason prompt) opened by the page and confirm it. */
export async function answerAsk(page, titleRe, text, okName) {
  const d = page.getByRole('dialog', { name: titleRe });
  await expect(d).toBeVisible();
  await d.getByRole('textbox').fill(text);
  await d.getByRole('button', { name: okName, exact: true }).click();
  return d;
}


/** Create or normalise a product through the admin API (full PUT), then put its stock exactly at `stock`. */
export async function upsertProduct(adminApi, managerApi, db, { name, barcode = null, unit, packUnit = null, packSize = 1, price = 0, cost = null, min = 0, stock = 0 }) {
  const body = { product_name: name, barcode, unit, pack_unit: packUnit, pack_size: packSize, price, cost_price: cost, min_stock_level: min };
  const found = await db.query('SELECT product_id FROM products WHERE product_name=$1', [name]);
  let id;
  if (found.rowCount) {
    id = found.rows[0].product_id;
    const res = await adminApi.put(`/api/products/${id}`, { data: body });
    expect(res.status(), await res.text()).toBe(200);
  } else {
    const res = await adminApi.post('/api/products', { data: { ...body, initial_stock: 0 } });
    expect(res.status(), await res.text()).toBe(201);
    id = (await res.json()).product_id;
  }
  await setStock(managerApi, db, id, stock);
  return id;
}
