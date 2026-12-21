// Malformed and extreme input on the create/update routes (API project).
// Rule for every case: the API answers 4xx with a Thai `error.message`, OR 2xx and the value reads back
// exactly as sent. A 5xx is a bug (expect.soft below names the case; the api() guard also fails the test).
//   reject = must be refused (4xx)            any = refused, or saved exactly as sent
// Rows that could show up on the real screens (services, products with a price, active promotions,
// packages on sale) are only ever changed through PUT on one dedicated row that is put back afterwards.
import { test, expect } from '../fixtures.mjs';
import { uniquePhone } from '../lib/accounts.mjs';
import { bangkokToday } from '../lib/dates.mjs';
import { API_PREFIX, NO_ID, THAI, customerCtx, ensureProduct, freeSlot, newCustomer, okJson, setStock } from './helpers.mjs';

const TEN_K = 'ก'.repeat(10_000);
const EMOJI = `${API_PREFIX} 💇‍♀️`;
const THAI_200 = 'ทดสอบชื่อภาษาไทยยาว'.repeat(20).slice(0, 200);
const YEAR = Number(bangkokToday().slice(0, 4));
// the brief's literal impossible date (February has no 30th in any year, so it is not a scheduling date)
const BAD_DAY = '2026-02-30';
const BAD_IDS = ['abc', '1.5', '-1'];

/**
 * Judge one answer. kind 'reject' -> must be 4xx + Thai message; 'any' -> 4xx + Thai, or 2xx and readBack(body) passes.
 * Returns the parsed body of a 2xx (or null).
 */
async function judge(label, res, kind, readBack) {
  const s = res.status();
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* not json */ }
  expect.soft(s, `${label}: server error -> ${text.slice(0, 200)}`).toBeLessThan(500);
  if (s >= 500) return null;
  if (s >= 400) {
    expect.soft(body?.error?.message ?? '', `${label}: 4xx without a Thai error.message -> ${text.slice(0, 200)}`).toMatch(THAI);
    return null;
  }
  expect.soft(kind, `${label}: must be refused but got ${s} -> ${text.slice(0, 200)}`).toBe('any');
  if (readBack) await readBack(body);
  return body;
}

test.describe('customers', () => {
  test('staff create/update a customer with odd names, dates, long text and bad ids @BUG-10', async ({ api, db }) => {
    const staff = await api('staff');
    const base = () => ({ customer_name: `${API_PREFIX} ลูกค้า`, phone: uniquePhone() });
    const readName = (sent) => async (c) => {
      const got = await okJson(await staff.get(`/api/customers/${c.customer_id}`));
      expect.soft(got.customer_name, 'customer_name read back').toBe(sent);
    };
    const cases = [
      ['name emoji', { customer_name: EMOJI }, 'any', readName(EMOJI)],
      ['name Thai 200', { customer_name: THAI_200 }, 'any', readName(THAI_200)],
      ['name 10,000', { customer_name: TEN_K }, 'reject'],
      ['name empty', { customer_name: '' }, 'reject'],
      ['name null', { customer_name: null }, 'reject'],
      ['phone null', { phone: null }, 'reject'],
      ['phone letters', { phone: 'abcdefghij' }, 'reject'],
      ['dob 02-30', { dob: BAD_DAY }, 'reject'],
      ['dob 99:99', { dob: '99:99' }, 'reject'],
      ['address Thai 200', { address: THAI_200 }, 'any', async (c) => {
        const got = await okJson(await staff.get(`/api/customers/${c.customer_id}`));
        expect.soft(got.address).toBe(THAI_200);
      }],
      ['notes 10,000', { notes: TEN_K }, 'reject'],
    ];
    for (const [label, patch, kind, readBack] of cases) {
      await judge(`POST /customers ${label}`, await staff.post('/api/customers', { data: { ...base(), ...patch } }), kind, readBack);
    }
    for (const id of BAD_IDS) {
      await judge(`PUT /customers/${id}`, await staff.put(`/api/customers/${id}`, { data: base() }), 'reject');
      await judge(`GET /customers/${id}`, await staff.get(`/api/customers/${id}`), 'reject');
    }
  });

  test('a customer edits their own profile with odd values', async ({ api, playwright, _guardStore }) => {
    const c = await newCustomer(api, { label: 'API ข้อมูลแปลก' });
    const me = await customerCtx(playwright, _guardStore, c.session);
    const readBack = (field, sent) => async () => {
      const got = await okJson(await me.get('/api/me'));
      expect.soft(got[field], `${field} read back`).toBe(sent);
    };
    const cases = [
      ['name emoji', { customer_name: EMOJI }, 'any', readBack('customer_name', EMOJI)],
      ['name null', { customer_name: null }, 'reject'],
      ['name empty', { customer_name: '  ' }, 'reject'],
      ['dob 02-30', { customer_name: c.name, dob: BAD_DAY }, 'reject'],
      ['nickname 10,000', { customer_name: c.name, nickname: TEN_K }, 'reject'],
      ['province Thai 200', { customer_name: c.name, province: THAI_200 }, 'any', readBack('province', THAI_200)],
      ['address Thai 200', { customer_name: c.name, address: THAI_200 }, 'any', readBack('address', THAI_200)],
      ['email junk', { customer_name: c.name, email: 'not-an-email' }, 'reject'],
      ['media_consent junk', { customer_name: c.name, media_consent: 'maybe' }, 'reject'],
    ];
    for (const [label, body, kind, rb] of cases) await judge(`PUT /me ${label}`, await me.put('/api/me', { data: body }), kind, rb);
    await judge('PUT /me/health 10,000', await me.put('/api/me/health', { data: { health: { conditions: TEN_K }, health_consent: true } }), 'reject');
  });
});

test.describe('appointments', () => {
  test('staff book / update an appointment with bad times, dates, ids and long text @BUG-10 @BUG-11', async ({ api, db }) => {
    const staff = await api('staff');
    const c = await newCustomer(api, { label: 'API นัดแปลก' });
    const slot = await freeSlot(db, { minutes: 30 });
    const base = { customer_id: c.customerId, service_id: 8, appointment_time: `${slot.date}T${slot.time}:00` };
    const made = [];
    const cases = [
      ['time 99:99', { appointment_time: `${slot.date}T99:99` }],
      ['date 02-30', { appointment_time: `${BAD_DAY}T11:00` }],
      ['time text', { appointment_time: 'พรุ่งนี้บ่ายสองโมง' }],
      ['time null', { appointment_time: null }],
      ['customer abc', { customer_id: 'abc' }],
      ['customer 1.5', { customer_id: 1.5 }],
      ['customer -1', { customer_id: -1 }],
      ['service -1', { service_id: -1 }],
      ['service 1.5', { service_id: 1.5 }],
      ['stylist 1e9', { staff_id: 1e9 }],
      ['table 10,000', { table_number: TEN_K }],
      ['table missing', { table_number: 'ZZ' }],
    ];
    try {
      for (const [label, patch] of cases) {
        const b = await judge(`POST /appointments ${label}`, await staff.post('/api/appointments', { data: { ...base, ...patch } }), 'reject');
        if (b?.appointment_id) made.push(b.appointment_id);
      }
      for (const id of BAD_IDS) {
        await judge(`PATCH /appointments/${id}`, await staff.patch(`/api/appointments/${id}`, { data: { status: 'CONFIRMED' } }), 'reject');
      }
      await judge('PATCH /appointments status junk', await staff.patch(`/api/appointments/${NO_ID}`, { data: { status: 'XYZ' } }), 'reject');
      await judge('GET /appointments date 02-30', await staff.get(`/api/appointments?from=${BAD_DAY}&to=${BAD_DAY}`), 'reject');
      await judge('GET /appointments ?date=02-30', await staff.get(`/api/appointments?date=${BAD_DAY}`), 'reject');
    } finally {
      for (const id of made) await staff.patch(`/api/appointments/${id}`, { data: { status: 'CANCELLED' } });
    }
  });

  test('a customer books / reschedules / cancels with bad times, ids, services and notes @BUG-10 @BUG-11', async ({ api, db, playwright, _guardStore }) => {
    const c = await newCustomer(api, { label: 'API จองแปลก' });
    const me = await customerCtx(playwright, _guardStore, c.session);
    const slot = await freeSlot(db, { minutes: 30 });
    const base = { service_ids: [8], appointment_time: `${slot.date}T${slot.time}:00` };
    const made = [];
    try {
      const cases = [
        ['time 99:99', { appointment_time: `${slot.date}T99:99:00` }, 'reject'],
        ['date 02-30', { appointment_time: `${BAD_DAY}T11:00:00` }, 'reject'],
        ['services abc', { service_ids: ['abc'] }, 'reject'],
        ['services -1', { service_ids: [-1] }, 'reject'],
        ['services 1.5', { service_ids: [1.5] }, 'reject'],
        ['services empty', { service_ids: [] }, 'reject'],
        ['services null', { service_ids: null }, 'reject'],
        ['stylist -1', { staff_id: -1 }, 'reject'],
        ['stylist abc', { staff_id: 'abc' }, 'reject'],
        ['note 10,000', { note: TEN_K }, 'reject'],
        ['table mode junk', { table_mode: 'xyz' }, 'reject'],
        ['table 10,000', { table_mode: 'manual', table_number: TEN_K }, 'reject'],
        ['note emoji', { note: EMOJI }, 'any', async (a) => {
          made.push(a.appointment_id);
          const list = await okJson(await me.get('/api/me/appointments'));
          expect.soft(list.find((x) => x.appointment_id === a.appointment_id)?.note, 'note read back').toBe(EMOJI);
        }],
      ];
      for (const [label, patch, kind, rb] of cases) {
        const b = await judge(`POST /me/appointments ${label}`, await me.post('/api/me/appointments', { data: { ...base, ...patch } }), kind, rb);
        if (b?.appointment_id && !made.includes(b.appointment_id)) made.push(b.appointment_id);
      }
      const own = made[0];
      expect(own, 'the emoji-note booking is the customer\'s own appointment for the next checks').toBeTruthy();
      for (const id of BAD_IDS) {
        await judge(`PATCH /me/appointments/${id}`, await me.patch(`/api/me/appointments/${id}`, { data: { appointment_time: base.appointment_time } }), 'reject');
        await judge(`POST /me/appointments/${id}/cancel`, await me.post(`/api/me/appointments/${id}/cancel`), 'reject');
        await judge(`GET /me/appointments/${id}/tables`, await me.get(`/api/me/appointments/${id}/tables?date=${slot.date}&time=${slot.time}`), 'reject');
      }
      await judge('PATCH own: time 99:99', await me.patch(`/api/me/appointments/${own}`, { data: { appointment_time: `${slot.date}T99:99:00` } }), 'reject');
      await judge('PATCH own: date 02-30', await me.patch(`/api/me/appointments/${own}`, { data: { appointment_time: `${BAD_DAY}T11:00:00` } }), 'reject');
      await judge('GET own tables: time 99:99', await me.get(`/api/me/appointments/${own}/tables?date=${slot.date}&time=99:99`), 'reject');
      await judge('GET own tables: date 02-30', await me.get(`/api/me/appointments/${own}/tables?date=${BAD_DAY}&time=11:00`), 'reject');
    } finally {
      for (const id of made) await me.post(`/api/me/appointments/${id}/cancel`);
    }
  });

  test('the public booking helpers with bad dates, times and service lists @BUG-11', async ({ api }) => {
    const anon = await api('anon');
    const today = bangkokToday();
    await judge('availability date 02-30', await anon.get(`/api/public/availability?date=${BAD_DAY}`), 'reject');
    await judge('availability date junk', await anon.get('/api/public/availability?date=abc'), 'reject');
    await judge('tables time 99:99', await anon.get(`/api/public/tables?date=${today}&time=99:99&service_ids=8`), 'reject');
    await judge('tables time 24:61', await anon.get(`/api/public/tables?date=${today}&time=24:61&service_ids=8`), 'reject');
    await judge('tables date 02-30', await anon.get(`/api/public/tables?date=${BAD_DAY}&time=11:00&service_ids=8`), 'reject');
    await judge('tables services abc', await anon.get(`/api/public/tables?date=${today}&time=11:00&service_ids=abc`), 'reject');
    await judge('tables services -1', await anon.get(`/api/public/tables?date=${today}&time=11:00&service_ids=-1`), 'reject');
  });
});

test.describe('stock, services, promotions, packages, purchase orders', () => {
  test('products: negative / huge / empty prices and stock, long text, bad ids (create, update, adjust) @BUG-10 @BUG-12 @BUG-14', async ({ api, db }) => {
    const admin = await api('admin');
    const manager = await api('manager');
    const pid = await ensureProduct(admin, db, { name: `${API_PREFIX} สินค้าค่าแปลก`, price: 0, min: 0 });
    const sane = { product_name: `${API_PREFIX} สินค้าค่าแปลก`, unit: 'ชิ้น', price: 0, min_stock_level: 0, pack_size: 1 };
    const readProduct = (field, sent) => async () => {
      const p = (await okJson(await admin.get('/api/products'))).find((x) => x.product_id === pid);
      expect.soft(typeof sent === 'number' ? Number(p[field]) : p[field], `${field} read back`).toBe(sent);
    };
    try {
      const put = [
        ['price -1', { price: -1 }, 'reject'],
        ['price abc', { price: 'abc' }, 'reject'],
        ['price null (required field left empty)', { price: null }, 'reject'],
        ['price "" (input cleared)', { price: '' }, 'reject'],
        ['price 1e9', { price: 1e9 }, 'any', readProduct('price', 1e9)],
        ['min stock 1e9', { min_stock_level: 1e9 }, 'any', readProduct('min_stock_level', 1e9)],
        ['cost -1', { cost_price: -1 }, 'reject'],
        ['pack size 1.5', { pack_size: 1.5 }, 'reject'],
        ['pack size 0', { pack_size: 0 }, 'reject'],
        ['name emoji', { product_name: EMOJI }, 'any', readProduct('product_name', EMOJI)],
        ['name Thai 200', { product_name: THAI_200 }, 'any', readProduct('product_name', THAI_200)],
        ['name empty', { product_name: '' }, 'reject'],
        ['barcode 10,000', { barcode: TEN_K }, 'reject'],
        ['unit empty', { unit: '' }, 'reject'],
        ['category abc', { category_id: 'abc' }, 'reject'],
        ['category -1', { category_id: -1 }, 'reject'],
      ];
      for (const [label, patch, kind, rb] of put) await judge(`PUT /products ${label}`, await admin.put(`/api/products/${pid}`, { data: { ...sane, ...patch } }), kind, rb);
      for (const [label, patch] of [['initial stock -1', { initial_stock: -1 }], ['price -1', { price: -1 }], ['name null', { product_name: null }]]) {
        await judge(`POST /products ${label}`, await admin.post('/api/products', { data: { ...sane, ...patch } }), 'reject');
      }
      for (const id of BAD_IDS) await judge(`PUT /products/${id}`, await admin.put(`/api/products/${id}`, { data: sane }), 'reject');
      // stock adjust
      const adjust = [
        ['quantity 0', { type: 'PURCHASE', quantity: 0, reason: 'e2e' }, 'reject'],
        ['quantity abc', { type: 'PURCHASE', quantity: 'abc', reason: 'e2e' }, 'reject'],
        ['reason empty', { type: 'PURCHASE', quantity: 1, reason: '' }, 'reject'],
        ['reason 10,000', { type: 'PURCHASE', quantity: 1, reason: TEN_K }, 'reject'],
        ['type junk', { type: 'GIFT', quantity: 1, reason: 'e2e' }, 'reject'],
        ['damage more than in stock', { type: 'DAMAGE', quantity: 1e6, reason: 'e2e' }, 'reject'],
        ['purchase 1e9', { type: 'PURCHASE', quantity: 1e9, reason: 'e2e ค่าใหญ่' }, 'any', async (r) => {
          expect.soft(Number(r.after), 'stock after +1e9').toBe(Number(r.before) + 1e9);
        }],
      ];
      for (const [label, body, kind, rb] of adjust) await judge(`POST /products/:id/adjust ${label}`, await manager.post(`/api/products/${pid}/adjust`, { data: body }), kind, rb);
      for (const id of BAD_IDS) await judge(`POST /products/${id}/adjust`, await manager.post(`/api/products/${id}/adjust`, { data: { type: 'PURCHASE', quantity: 1, reason: 'e2e' } }), 'reject');
    } finally {
      await admin.put(`/api/products/${pid}`, { data: sane });
      await setStock(manager, db, pid, 0);
    }
  });

  test('services: negative / huge / empty price, zero / fractional duration, long names, bad ids @BUG-10 @BUG-12 @BUG-14', async ({ api, db }) => {
    const admin = await api('admin');
    const name = `${API_PREFIX} บริการค่าแปลก`;
    const sane = { service_name: name, price: 1, duration_minutes: 30 };
    const found = await db.query('SELECT service_id FROM services WHERE service_name=$1', [name]);
    const sid = found.rowCount ? found.rows[0].service_id : (await okJson(await admin.post('/api/services', { data: sane }), 201)).service_id;
    const readService = (field, sent) => async () => {
      const s = (await okJson(await admin.get('/api/services'))).find((x) => x.service_id === sid);
      expect.soft(typeof sent === 'number' ? Number(s[field]) : s[field], `${field} read back`).toBe(sent);
    };
    try {
      const cases = [
        ['price -1', { price: -1 }, 'reject'],
        ['price 1e9', { price: 1e9 }, 'any', readService('price', 1e9)],
        ['price "" (input cleared)', { price: '' }, 'reject'],
        ['price null (required field left empty)', { price: null }, 'reject'],
        ['duration 0', { duration_minutes: 0 }, 'reject'],
        ['duration 1.5', { duration_minutes: 1.5 }, 'reject'],
        ['duration -30', { duration_minutes: -30 }, 'reject'],
        ['name emoji', { service_name: EMOJI }, 'any', readService('service_name', EMOJI)],
        ['name Thai 200', { service_name: THAI_200 }, 'any', readService('service_name', THAI_200)],
        ['name null', { service_name: null }, 'reject'],
        ['category abc', { category_id: 'abc' }, 'reject'],
        ['category 1e9', { category_id: 1e9 }, 'reject'],
      ];
      for (const [label, patch, kind, rb] of cases) await judge(`PUT /services ${label}`, await admin.put(`/api/services/${sid}`, { data: { ...sane, ...patch } }), kind, rb);
      await judge('POST /services price -1', await admin.post('/api/services', { data: { ...sane, price: -1 } }), 'reject');
      for (const id of BAD_IDS) await judge(`PUT /services/${id}`, await admin.put(`/api/services/${id}`, { data: sane }), 'reject');
    } finally {
      await admin.put(`/api/services/${sid}`, { data: sane });
    }
  });

  test('promotions: impossible dates, zero / negative / huge discounts, long names, bad ids @BUG-10 @BUG-11 @BUG-12', async ({ api, db }) => {
    const manager = await api('manager');
    const name = `${API_PREFIX} โปรค่าแปลก`;
    // always in the past, so it can never be picked at a real checkout
    const sane = { promo_name: name, discount_type: 'FIXED', discount_value: 10, min_spend: 0, start_date: `${YEAR - 2}-01-01`, end_date: `${YEAR - 2}-01-31` };
    const found = await db.query('SELECT promo_id FROM promotions WHERE promo_name=$1', [name]);
    const id = found.rowCount ? found.rows[0].promo_id : (await okJson(await manager.post('/api/promotions', { data: sane }), 201)).promo_id;
    const readPromo = (field, sent) => async () => {
      const p = (await okJson(await manager.get('/api/promotions'))).find((x) => x.promo_id === id);
      expect.soft(typeof sent === 'number' ? Number(p[field]) : p[field], `${field} read back`).toBe(sent);
    };
    try {
      const cases = [
        ['start 02-30', { start_date: BAD_DAY, end_date: '2026-03-31' }, 'reject'],
        ['end 02-30', { start_date: '2026-02-01', end_date: BAD_DAY }, 'reject'],
        ['start 99:99', { start_date: `${YEAR - 2}-01-01T99:99` }, 'reject'],
        ['start text', { start_date: 'เมื่อวานนี้นะจ๊ะ' }, 'reject'],
        ['end before start', { start_date: `${YEAR - 2}-02-01`, end_date: `${YEAR - 2}-01-01` }, 'reject'],
        ['value 0', { discount_value: 0 }, 'reject'],
        ['value -1', { discount_value: -1 }, 'reject'],
        ['value 1e9', { discount_value: 1e9 }, 'any', readPromo('discount_value', 1e9)],
        ['percent 150', { discount_type: 'PERCENT', discount_value: 150 }, 'reject'],
        ['min spend -1', { min_spend: -1 }, 'reject'],
        ['min spend 1e9', { min_spend: 1e9 }, 'any', readPromo('min_spend', 1e9)],
        ['type junk', { discount_type: 'FREE' }, 'reject'],
        ['name emoji', { promo_name: EMOJI }, 'any', readPromo('promo_name', EMOJI)],
        ['name Thai 200', { promo_name: THAI_200 }, 'any', readPromo('promo_name', THAI_200)],
        ['name null', { promo_name: null }, 'reject'],
      ];
      for (const [label, patch, kind, rb] of cases) await judge(`PUT /promotions ${label}`, await manager.put(`/api/promotions/${id}`, { data: { ...sane, ...patch } }), kind, rb);
      await judge('POST /promotions start 02-30', await manager.post('/api/promotions', { data: { ...sane, start_date: BAD_DAY, end_date: '2026-03-31' } }), 'reject');
      for (const bad of BAD_IDS) await judge(`PUT /promotions/${bad}`, await manager.put(`/api/promotions/${bad}`, { data: sane }), 'reject');
    } finally {
      await manager.put(`/api/promotions/${id}`, { data: sane });
    }
  });

  test('packages: zero / fractional / huge uses and prices, bad services, long text, bad ids @BUG-10', async ({ api, db }) => {
    const admin = await api('admin');
    const name = `${API_PREFIX} แพ็กเกจค่าแปลก`;
    const sane = { voucher_name: name, service_id: 8, uses: 3, price: 100, validity_months: 1, description: null };
    const found = await db.query('SELECT voucher_id FROM vouchers WHERE voucher_name=$1', [name]);
    const id = found.rowCount ? found.rows[0].voucher_id : (await okJson(await admin.post('/api/vouchers', { data: sane }), 201)).voucher_id;
    await admin.patch(`/api/vouchers/${id}`, { data: { is_active: false } }); // never on sale
    const readVoucher = (field, sent) => async () => {
      const v = (await okJson(await admin.get('/api/vouchers/all'))).find((x) => x.voucher_id === id);
      expect.soft(v[field], `${field} read back`).toBe(sent);
    };
    try {
      const cases = [
        ['uses 0', { uses: 0 }], ['uses 1.5', { uses: 1.5 }], ['uses 1e9', { uses: 1e9 }],
        ['price 0', { price: 0 }], ['price -1', { price: -1 }], ['price 1e9', { price: 1e9 }],
        ['months -1', { validity_months: -1 }], ['months 1.5', { validity_months: 1.5 }],
        ['service abc', { service_id: 'abc' }], ['service -1', { service_id: -1 }], ['service 1.5', { service_id: 1.5 }],
        ['service missing', { service_id: NO_ID }], ['description 10,000', { description: TEN_K }], ['name null', { voucher_name: null }],
      ];
      for (const [label, patch] of cases) await judge(`PUT /vouchers ${label}`, await admin.put(`/api/vouchers/${id}`, { data: { ...sane, ...patch } }), 'reject');
      await judge('PUT /vouchers name emoji', await admin.put(`/api/vouchers/${id}`, { data: { ...sane, voucher_name: EMOJI } }), 'any', readVoucher('voucher_name', EMOJI));
      await judge('PUT /vouchers name Thai 200', await admin.put(`/api/vouchers/${id}`, { data: { ...sane, voucher_name: THAI_200 } }), 'any', readVoucher('voucher_name', THAI_200));
      await judge('POST /vouchers uses 0', await admin.post('/api/vouchers', { data: { ...sane, uses: 0 } }), 'reject');
      await judge('PATCH /vouchers is_active "yes"', await admin.patch(`/api/vouchers/${id}`, { data: { is_active: 'yes' } }), 'reject');
      for (const bad of BAD_IDS) {
        await judge(`PUT /vouchers/${bad}`, await admin.put(`/api/vouchers/${bad}`, { data: sane }), 'reject');
        await judge(`PATCH /vouchers/${bad}`, await admin.patch(`/api/vouchers/${bad}`, { data: { is_active: false } }), 'reject');
        await judge(`DELETE /vouchers/${bad}`, await admin.delete(`/api/vouchers/${bad}`), 'reject');
      }
    } finally {
      await admin.put(`/api/vouchers/${id}`, { data: sane });
      await admin.patch(`/api/vouchers/${id}`, { data: { is_active: false } });
    }
  });

  test('purchase orders: zero / negative / fractional / huge quantities and costs, bad products, bad ids @BUG-10 @BUG-12', async ({ api, db }) => {
    const manager = await api('manager');
    const admin = await api('admin');
    const pid = await ensureProduct(admin, db, { name: `${API_PREFIX} สินค้าใบสั่งซื้อแปลก`, price: 0, min: 0 });
    const item = { product_id: pid, unit_type: 'BASE', quantity_ordered: 1, unit_cost: 1 };
    const made = [];
    const readPo = (sent) => async (po) => {
      made.push(po.po_id);
      const row = (await okJson(await manager.get('/api/purchase-orders'))).find((x) => x.po_id === po.po_id);
      expect.soft(Number(row.items[0].quantity_ordered), 'quantity read back').toBe(sent.quantity_ordered);
      expect.soft(Number(row.items[0].unit_cost), 'unit cost read back').toBe(sent.unit_cost);
      expect.soft(Number(row.total_cost), 'total read back').toBe(sent.quantity_ordered * sent.unit_cost);
    };
    try {
      const cases = [
        ['quantity 0', { quantity_ordered: 0 }, 'reject'],
        ['quantity -1', { quantity_ordered: -1 }, 'reject'],
        ['quantity 1.5', { quantity_ordered: 1.5 }, 'reject'],
        ['quantity 1e9', { quantity_ordered: 1e9 }, 'any', readPo({ quantity_ordered: 1e9, unit_cost: 1 })],
        ['cost -1', { unit_cost: -1 }, 'reject'],
        ['cost 1e9', { unit_cost: 1e9 }, 'any', readPo({ quantity_ordered: 1, unit_cost: 1e9 })],
        ['product abc', { product_id: 'abc' }, 'reject'],
        ['product 1.5', { product_id: 1.5 }, 'reject'],
        ['product -1', { product_id: -1 }, 'reject'],
        ['product missing', { product_id: NO_ID }, 'reject'],
        ['unit type junk', { unit_type: 'BOX' }, 'reject'],
      ];
      for (const [label, patch, kind, rb] of cases) {
        const b = await judge(`POST /purchase-orders ${label}`, await manager.post('/api/purchase-orders', { data: { items: [{ ...item, ...patch }] } }), kind, rb);
        if (b?.po_id && !made.includes(b.po_id)) made.push(b.po_id);
      }
      for (const [label, body] of [['items empty', { items: [] }], ['items null', { items: null }], ['supplier abc', { supplier_id: 'abc', items: [item] }], ['supplier missing', { supplier_id: NO_ID, items: [item] }]]) {
        const b = await judge(`POST /purchase-orders ${label}`, await manager.post('/api/purchase-orders', { data: body }), 'reject');
        if (b?.po_id) made.push(b.po_id);
      }
      for (const bad of BAD_IDS) {
        await judge(`POST /purchase-orders/${bad}/receive`, await manager.post(`/api/purchase-orders/${bad}/receive`), 'reject');
        await judge(`POST /purchase-orders/${bad}/cancel`, await manager.post(`/api/purchase-orders/${bad}/cancel`), 'reject');
      }
    } finally {
      for (const poId of made) await manager.post(`/api/purchase-orders/${poId}/cancel`);
    }
  });
});

test.describe('ids and bodies', () => {
  test('non-numeric, fractional and negative ids in the URL of the other read / bill routes @BUG-10', async ({ api }) => {
    const staff = await api('staff');
    const manager = await api('manager');
    for (const id of BAD_IDS) {
      const calls = [
        ['GET /sessions/:id', () => staff.get(`/api/sessions/${id}`)],
        ['POST /sessions/:id/services', () => staff.post(`/api/sessions/${id}/services`, { data: { service_id: 8 } })],
        ['POST /sessions/:id/presets', () => staff.post(`/api/sessions/${id}/presets`, { data: { preset_id: 1 } })],
        ['POST /sessions/:id/products', () => staff.post(`/api/sessions/${id}/products`, { data: { product_id: 1, quantity: 1 } })],
        ['POST /sessions/:id/quote', () => staff.post(`/api/sessions/${id}/quote`, { data: {} })],
        ['POST /sessions/:id/checkout', () => staff.post(`/api/sessions/${id}/checkout`, { data: { payment_method: 'CASH' } })],
        ['POST /sessions/:id/cancel', () => staff.post(`/api/sessions/${id}/cancel`, { data: { reason: 'e2e' } })],
        ['GET /orders/:id/receipt', () => staff.get(`/api/orders/${id}/receipt`)],
        ['POST /orders/:id/void', () => manager.post(`/api/orders/${id}/void`, { data: { reason: 'e2e ทดสอบ' } })],
        ['POST /orders/:id/correct', () => manager.post(`/api/orders/${id}/correct`, { data: { reason: 'e2e ทดสอบ' } })],
        ['GET /presets/:id/check', () => staff.get(`/api/presets/${id}/check`)],
        ['GET /customers/:id/vouchers', () => staff.get(`/api/customers/${id}/vouchers`), 'any'], // a list: [] for an unknown customer is fine
        ['POST /customers/:id/vouchers', () => staff.post(`/api/customers/${id}/vouchers`, { data: { voucher_id: 9, payment_method: 'CASH' } })],
        ['POST /customers/:id/reset-password', () => staff.post(`/api/customers/${id}/reset-password`, { data: { password: 'abcdef12' } })],
        ['PUT /customers/history/:id', () => staff.put(`/api/customers/history/${id}`, { data: { hair_condition: 'e2e' } })],
        ['DELETE /sessions/:id/lines/:id', () => manager.delete(`/api/sessions/${id}/lines/${id}`, { data: { reason: 'e2e' } })],
        ['PUT /sessions/:id/lines/:id/formula', () => staff.put(`/api/sessions/${id}/lines/${id}/formula`, { data: { items: [{ product_id: 1, quantity_used: 1 }] } })],
      ];
      for (const [what, call, kind = 'reject'] of calls) await judge(`${what} id=${id}`, await call(), kind);
    }
  });

  test('broken JSON, the wrong content type and an oversized body are refused cleanly @BUG-13', async ({ api }) => {
    const staff = await api('staff');
    await judge('broken JSON', await staff.post('/api/customers', { headers: { 'Content-Type': 'application/json' }, data: '{"customer_name": "x",' }), 'reject');
    await judge('text/plain body', await staff.post('/api/customers', { headers: { 'Content-Type': 'text/plain' }, data: 'customer_name=x' }), 'reject');
    await judge('JSON body over 1 MB', await staff.post('/api/customers', { data: { customer_name: 'x', phone: uniquePhone(), notes: 'ก'.repeat(1_100_000) } }), 'reject');
    await judge('JSON array body', await staff.post('/api/customers', { data: [1, 2, 3] }), 'reject');
  });
});
