// Concurrent requests (API project). Each race fires the requests together with Promise.all from
// separate request contexts, then checks the DATABASE: exactly one request may win, and money / stock /
// package counts must change exactly once. A double deduction or a double receipt would be Critical.
import { test, expect } from '../fixtures.mjs';
import {
  API_PREFIX, SVC_HAIRCUT, cleanSession, customerCtx, ensurePackage, ensureProduct, freeSlot, makeBill, newCustomer, okJson,
  openSessionApi, pickFreeTable, presetByName, quietTables, sellPackage, setStock, statuses, stockOf, stockUpPreset,
} from './helpers.mjs';

const PRESET_WASH = 'สระไดร์';

test.describe('races', () => {
  test('two customers book the same stylist, time and table at once: one booking, the other gets 409', async ({ api, db, playwright, _guardStore }) => {
    const [A, B] = [await newCustomer(api, { label: 'API แข่งจอง A' }), await newCustomer(api, { label: 'API แข่งจอง B' })];
    const { rows: [stylist] } = await db.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE s.is_active AND r.role_name='staff' ORDER BY s.staff_id DESC LIMIT 1`);
    const [table] = await quietTables(db, 1);
    const slot = await freeSlot(db, { minutes: 30, staffId: stylist.staff_id, tables: [table] });
    const body = { service_ids: [8], staff_id: stylist.staff_id, appointment_time: `${slot.date}T${slot.time}:00`, table_mode: 'manual', table_number: table };
    const ctxs = [await customerCtx(playwright, _guardStore, A.session), await customerCtx(playwright, _guardStore, B.session)];
    const res = await Promise.all(ctxs.map((c) => c.post('/api/me/appointments', { data: body })));
    const won = [];
    try {
      for (const [i, r] of res.entries()) if (r.status() === 201) won.push({ ctx: ctxs[i], id: (await r.json()).appointment_id });
      expect(statuses(res), await Promise.all(res.map((r) => r.text())).then((t) => t.join(' | '))).toEqual([201, 409]);
      const { rows } = await db.query(
        `SELECT appointment_id FROM appointments WHERE customer_id = ANY($1) AND status IN ('PENDING','CONFIRMED') AND appointment_time = $2::timestamp`,
        [[A.customerId, B.customerId], `${slot.date} ${slot.time}:00`]);
      expect(rows.length, 'active bookings for that stylist/time/table').toBe(1);
    } finally {
      for (const w of won) await w.ctx.post(`/api/me/appointments/${w.id}/cancel`);
    }
  });

  test('checking out the same session twice at once: one COMPLETED bill, package and stock deducted once', async ({ api, db }) => {
    const manager = await api('manager');
    const staff = await api('staff');
    const C = await newCustomer(api, { label: 'API เช็คบิลซ้อน' });
    const { rows: [pkg] } = await db.query(`SELECT voucher_id FROM vouchers WHERE is_active AND service_id=$1 ORDER BY voucher_id LIMIT 1`, [SVC_HAIRCUT]);
    const cv = await sellPackage(staff, C.customerId, pkg.voucher_id);
    const preset = await presetByName(db, PRESET_WASH);
    await stockUpPreset(manager, db, preset);
    const s = await openSessionApi(staff, db, C.customerId);
    await okJson(await staff.post(`/api/sessions/${s.sessionId}/services`, { data: { service_id: SVC_HAIRCUT } }), 201);
    await okJson(await staff.post(`/api/sessions/${s.sessionId}/presets`, { data: { preset_id: preset.preset_id } }), 201);
    const stockBefore = await Promise.all(preset.items.map((i) => stockOf(db, i.product_id)));
    const usesBefore = Number((await db.query('SELECT remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [cv])).rows[0].remaining_treatments);
    const body = { customer_voucher_id: cv, payment_method: 'CASH' };
    const res = await Promise.all([staff, await api('manager')].map((c) => c.post(`/api/sessions/${s.sessionId}/checkout`, { data: body })));
    expect(statuses(res), (await Promise.all(res.map((r) => r.text()))).join(' | ')).toEqual([200, 400]);
    const { rows: orders } = await db.query(`SELECT order_id, status, voucher_treatments FROM orders WHERE session_id=$1`, [s.sessionId]);
    expect(orders.map((o) => o.status)).toEqual(['COMPLETED']);
    expect(Number(orders[0].voucher_treatments)).toBe(1);
    const usesAfter = Number((await db.query('SELECT remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [cv])).rows[0].remaining_treatments);
    expect(usesAfter, 'package uses deducted exactly once').toBe(usesBefore - 1);
    expect(await Promise.all(preset.items.map((i) => stockOf(db, i.product_id))), 'checkout must not move stock').toEqual(stockBefore);
    const { rows: [{ n }] } = await db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action='CONFIRM_PAYMENT' AND target_id=$1`, [orders[0].order_id]);
    expect(n, 'CONFIRM_PAYMENT audit rows').toBe(1);
  });

  test('receiving the same purchase order twice at once: stock goes up once', async ({ api, db }) => {
    const manager = await api('manager');
    const admin = await api('admin');
    const productId = await ensureProduct(admin, db, { name: `${API_PREFIX} สินค้ารับของพร้อมกัน`, price: 0, min: 0 });
    const before = await stockOf(db, productId);
    const po = await okJson(await manager.post('/api/purchase-orders', { data: { items: [{ product_id: productId, unit_type: 'BASE', quantity_ordered: 7, unit_cost: 10 }] } }), 201);
    const res = await Promise.all([await api('staff'), manager].map((c) => c.post(`/api/purchase-orders/${po.po_id}/receive`)));
    expect(statuses(res), (await Promise.all(res.map((r) => r.text()))).join(' | ')).toEqual([200, 400]);
    expect(await stockOf(db, productId)).toBe(before + 7);
    const { rows: [{ n }] } = await db.query(`SELECT count(*)::int AS n FROM inventory_logs WHERE po_id=$1`, [po.po_id]);
    expect(n, 'PURCHASE log rows for the PO').toBe(1);
    const { rows: [p] } = await db.query('SELECT status FROM purchase_orders WHERE po_id=$1', [po.po_id]);
    expect(p.status).toBe('RECEIVED');
  });

  test('a package with 1 use left, used by two bills at once: exactly one bill gets it', async ({ api, db }) => {
    const manager = await api('manager');
    const admin = await api('admin');
    const D = await newCustomer(api, { label: 'API แพ็กเกจแข่ง' });
    const pkg = await ensurePackage(admin, db, { name: `${API_PREFIX} แพ็กเกจ 1 ครั้ง`, serviceId: SVC_HAIRCUT, uses: 1 });
    let cv;
    try { cv = await sellPackage(manager, D.customerId, pkg.id); } finally { await pkg.stopSelling(); }
    // two OPEN bills for the same customer: a correction bill (no table) + a table session
    const first = await makeBill(manager, db, { customerId: D.customerId, lines: [{ service: SVC_HAIRCUT }] });
    const corr = await okJson(await manager.post(`/api/orders/${first.orderId}/correct`, { data: { reason: 'e2e แพ็กเกจแข่ง' } }), 201);
    const s = await openSessionApi(manager, db, D.customerId);
    await okJson(await manager.post(`/api/sessions/${s.sessionId}/services`, { data: { service_id: SVC_HAIRCUT } }), 201);
    const body = { customer_voucher_id: cv, payment_method: 'CASH' };
    const res = await Promise.all([
      (await api('manager')).post(`/api/sessions/${corr.session_id}/checkout`, { data: body }),
      (await api('staff')).post(`/api/sessions/${s.sessionId}/checkout`, { data: body }),
    ]);
    const texts = await Promise.all(res.map((r) => r.text()));
    try {
      expect(statuses(res), texts.join(' | ')).toEqual([200, 400]);
      expect(texts.find((t, i) => res[i].status() === 400)).toMatch(/ใช้ครบ/);
      const { rows: [card] } = await db.query('SELECT remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [cv]);
      expect(Number(card.remaining_treatments)).toBe(0);
      const { rows: used } = await db.query(`SELECT order_id FROM orders WHERE customer_voucher_id=$1 AND status='COMPLETED'`, [cv]);
      expect(used.length, 'completed bills that used the card').toBe(1);
    } finally {
      // whichever bill lost is still open: empty and cancel it so nothing is left on a table
      for (const sid of [corr.session_id, s.sessionId]) await cleanSession(manager, sid);
    }
  });

  test('the same preset applied twice at once when stock is enough for one: one succeeds, stock never goes negative', async ({ api, db }) => {
    const admin = await api('admin');
    const manager = await api('manager');
    const productId = await ensureProduct(admin, db, { name: `${API_PREFIX} น้ำยาแข่ง`, price: 0, min: 0, unit: 'ml' });
    const presetName = `${API_PREFIX} Preset แข่งสต๊อก`;
    const presetBody = { preset_name: presetName, service_id: 8, items: [{ product_id: productId, quantity_used: 10 }] };
    // re-used between runs. Switched on/off through the DB: PUT /presets/:id of a preset that was ever used fails (BUG-18)
    const found = await db.query('SELECT preset_id FROM presets WHERE preset_name=$1', [presetName]);
    const presetId = found.rowCount ? found.rows[0].preset_id : (await okJson(await admin.post('/api/presets', { data: presetBody }), 201)).preset_id;
    await db.query('UPDATE presets SET is_active = TRUE WHERE preset_id=$1', [presetId]);
    const { rows: items } = await db.query('SELECT product_id, quantity_used::float AS q FROM preset_items WHERE preset_id=$1', [presetId]);
    expect(items, 'the race preset uses 10 of the race product').toEqual([{ product_id: productId, q: 10 }]);
    await setStock(manager, db, productId, 15);
    const [X, Y] = [await newCustomer(api, { label: 'API Preset แข่ง X' }), await newCustomer(api, { label: 'API Preset แข่ง Y' })];
    const sx = await openSessionApi(manager, db, X.customerId);
    const sy = await openSessionApi(manager, db, Y.customerId, { avoid: [sx.table] });
    try {
      const res = await Promise.all([
        (await api('staff')).post(`/api/sessions/${sx.sessionId}/presets`, { data: { preset_id: presetId } }),
        (await api('staff2')).post(`/api/sessions/${sy.sessionId}/presets`, { data: { preset_id: presetId } }),
      ]);
      const texts = await Promise.all(res.map((r) => r.text()));
      expect(statuses(res), texts.join(' | ')).toEqual([201, 409]);
      expect(texts.find((t, i) => res[i].status() === 409)).toMatch(/สต๊อก/);
      expect(await stockOf(db, productId)).toBe(5);
      const { rows: [{ n }] } = await db.query(`SELECT count(*)::int AS n FROM inventory_logs WHERE product_id=$1 AND session_id = ANY($2)`, [productId, [sx.sessionId, sy.sessionId]]);
      expect(n, 'USAGE log rows').toBe(1);
    } finally {
      await cleanSession(manager, sx.sessionId);
      await cleanSession(manager, sy.sessionId);
      await db.query('UPDATE presets SET is_active = FALSE WHERE preset_id=$1', [presetId]); // keep it off the front-desk list
    }
  });

  // A race: one try can serialise by luck, so it is tried up to 3 times (fresh customer + free tables each time).
  // The bug is reproduced as soon as ANY try leaves two open sessions; the test passes only if every try serialised.
  test('the same customer seated at two tables at once: only one open session @BUG-09', async ({ api, db }) => {
    const manager = await api('manager');
    const [staff, staff2] = [await api('staff'), await api('staff2')];
    const tries = [];
    try {
      for (let i = 1; i <= 3; i++) {
        const E = await newCustomer(api, { label: `API เปิดโต๊ะซ้อน ${i}` });
        const t1 = await pickFreeTable(db);
        const t2 = await pickFreeTable(db, { avoid: [t1] });
        const res = await Promise.all([
          staff.post('/api/sessions', { data: { table_number: t1, customer_id: E.customerId } }),
          staff2.post('/api/sessions', { data: { table_number: t2, customer_id: E.customerId } }),
        ]);
        const texts = await Promise.all(res.map((r) => r.text()));
        const { rows } = await db.query(`SELECT session_id, table_number FROM service_sessions WHERE customer_id=$1 AND status='OPEN'`, [E.customerId]);
        tries.push({ i, statuses: statuses(res), texts, rows });
        if (rows.length > 1) break; // reproduced
        for (const r of rows) await cleanSession(manager, r.session_id); // free the table for the next try
        tries[tries.length - 1].cleaned = true;
      }
      const doubled = tries.find((t) => t.rows.length > 1);
      expect(doubled, `try ${doubled?.i}: ${doubled?.statuses} -> open sessions for one customer: ${JSON.stringify(doubled?.rows)}`).toBeUndefined();
      for (const t of tries) expect(t.statuses, `try ${t.i}: ${t.texts.join(' | ')}`).toEqual([201, 409]);
    } finally {
      for (const t of tries) if (!t.cleaned) for (const r of t.rows) await cleanSession(manager, r.session_id);
    }
  });
});
