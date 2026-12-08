# เว็บลูกค้า (customer-web) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ยกเว็บ MY88 ของเพื่อนมาเป็น `customer-web/` แล้วให้ทุกหน้าที่มีข้อมูลอ่าน/เขียนฐานข้อมูล Salon CRM ผ่าน API

**Architecture:** Backend Express เดิมได้ migration (ช่องลูกค้าใหม่, หมายเหตุนัด, นัดหลายบริการ), endpoint สาธารณะ `/api/public/catalog`, และขยาย auth/`/me`/appointments. `customer-web/` เป็น static HTML/JS ของเพื่อน เปลี่ยนเฉพาะสคริปต์ข้อมูลให้เรียก API ผ่าน `api-client.js` + `catalog.js`. เว็บพนักงาน React แสดงข้อมูลใหม่

**Tech Stack:** Node 20 + Express 5 + zod + pg, `node:test` + supertest; HTML/CSS/vanilla JS (ไม่มี build); React (Vite) สำหรับเว็บพนักงาน

**Spec:** `docs/superpowers/specs/2026-12-08-customer-web-design.md` (อ่านคู่กับแผนนี้ทุก task)

## Global Constraints

- **ฐานข้อมูลเดียวที่ใช้ = Neon ใน `server/.env`** (เจ้าของร้านอนุมัติ 8 ธ.ค. 2026: ข้อมูลบน Neon ยังเป็นชุดทดลอง ร้านจะส่งข้อมูลจริงมาหลังทุกอย่างเสร็จ) — ทั้งเทสต์อัตโนมัติและการเปิดเว็บตรวจในเครื่อง
- **ห้ามล้าง/สร้าง schema ใหม่บน Neon**: ห้ามรัน `core.test.js`, `npm run db:reset`, `db:demo`, `db:migrate` และห้ามรัน `schema.sql` ทั้งไฟล์; เปลี่ยน schema ได้ทางเดียวคือ `node src/db/apply-migration.js src/db/migrations/2026-12-08-customer-web.sql` (Task 1) หลัง dump แล้ว
- **เทสต์ใหม่ต้องไม่แตะข้อมูลทดลองของร้าน**: ข้อมูลที่ต้องแก้/เพิ่มบนตารางร่วม (staff, services, appointments ของคนอื่น) ทำใน transaction แล้ว `ROLLBACK` (แบบ `server/test/booked.test.js`); เทสต์ผ่าน API สร้างลูกค้าทดสอบเอง (เบอร์ `0990000300`–`0990000399`, อีเมล `*@test.invalid`) และลบทิ้งก่อน/หลังทุกเทสต์; ห้ามเรียก endpoint ที่เขียน `audit_logs` (ลบไม่ได้) เช่น staff สร้าง/แก้ลูกค้า, ขาย Voucher, staff login
- **เทสต์ต้องไม่อ้าง id/จำนวนแถวของข้อมูลทดลอง** — หา id ที่ต้องใช้ด้วย query (เช่น staff role `manager` ที่ active) หรือสร้างเองใน transaction
- Commit ในเครื่องบน `main` ได้ **ห้าม `git push`** จนเจ้าของร้านบอก
- ข้อความ commit ลงท้าย `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- รหัสผ่านลูกค้าขั้นต่ำ 6 ตัว; รูปแบบเบอร์ `^0\d{8,9}$` (เดิม)
- error ทุก endpoint: `{ "error": { "code", "message", "details" } }` ข้อความภาษาไทย
- ห้ามแก้ข้อมูลติดต่อร้าน (โทร 099-239-9535, `https://lin.ee/8wBuZTO`, Google Maps), เนื้อหา About, ชื่อร้าน MY88 SALON
- คง HTML/CSS/class ของเพื่อนไว้ สร้างการ์ดจากข้อมูลจริงด้วยโครงเดียวกับการ์ดเดิม
- เว็บสาธารณะห้ามได้รับ `cost_price`, `current_stock`, `barcode`, เบอร์/LINE ของพนักงาน
- สถานะนัดที่แสดงลูกค้าหลังจอง: "ส่งคำขอจองแล้ว รอร้านยืนยัน" (ห้ามคำว่า "ยืนยันแล้ว" จนกว่า status = `CONFIRMED`)
- ป้ายสถานะนัด (ไทย): `PENDING` รอร้านยืนยัน, `CONFIRMED` ร้านยืนยันแล้ว, `IN_SERVICE` กำลังรับบริการ, `DONE` เสร็จแล้ว, `CANCELLED` ยกเลิกแล้ว

## Review Focus

1. **Access token หมดอายุ (15 นาที) ระหว่างกรอกฟอร์มจอง** → กดยืนยันแล้วต้อง refresh อัตโนมัติและส่งสำเร็จ ไม่เด้งไปหน้า login — Task 8 (ตรวจด้วยการตั้ง `ACCESS_TOKEN_TTL=20s`)
2. **อีเมลตัวพิมพ์ต่างกัน/มีช่องว่าง** (`  Mali@X.com `) → ถือเป็นอีเมลเดียวกันทั้งตอนสมัคร ล็อกอิน และแก้ไขบัญชี — Task 3, 4
3. **ลูกค้า walk-in (มีเบอร์ ไม่มีรหัส) สมัครด้วยอีเมลที่คนอื่นใช้แล้ว** → 409 และแถวเดิมไม่ถูกแก้ครึ่ง ๆ — Task 3
4. **ลูกค้าเก่าแก้โปรไฟล์จากแอปมือถือ/เว็บ React เดิม (ไม่ส่งช่องใหม่)** → ช่องใหม่ (ชื่อเล่น, อีเมล ฯลฯ) ต้องไม่ถูกล้าง — Task 4
5. **Server หลับ (Render free) ตอนเปิดหน้าบริการ/บัตรของขวัญ** → แสดง "โหลดข้อมูลไม่สำเร็จ" + ปุ่มลองใหม่ ไม่ใช่หน้าว่างหรือการ์ดตัวอย่างของเพื่อน — Task 8, 11

---

### Task 0: สำรองข้อมูล (git + Neon) + harness เทสต์

**Files:**
- Modify: `docs/BACKUPS.md` (แถวใหม่ในตาราง "จุดสำรอง")
- Create: `server/test/customer-web.test.js` (เฉพาะ harness)

**Interfaces:**
- Produces: harness ใน `customer-web.test.js` (ใช้ `DATABASE_URL` ของ `server/.env` = Neon; ตั้ง `process.env.NODE_ENV = 'test'` ก่อน import app เพื่อปิด rate limit):
  - `app`, `pool`
  - `inTx(fn: (db) => Promise<T>) -> Promise<T>` — BEGIN … ROLLBACK เสมอ (เหมือน `booked.test.js`)
  - `TEST_PHONES` = `'0990000300'`…`'0990000309'`; `cleanup() -> Promise<void>` — ลบ `appointments` (cascade `appointment_services`), `refresh_tokens`, `customer_vouchers` ของลูกค้าที่ `phone` อยู่ใน `TEST_PHONES` หรือ `email LIKE '%@test.invalid'` แล้วลบลูกค้าเหล่านั้น; เรียกใน `beforeEach` และ `after` (แล้ว `pool.end()`)
  - `makeCustomer({ phone, name?, password?, email? }) -> Promise<{ customer_id }>` — INSERT ตรง (bcrypt ถ้ามี password)
  - `customerAuth(customerId) -> { Authorization }`, `staffAuth() -> Promise<{ Authorization }>` — sign token ด้วย `signAccessToken` (ไม่ผ่าน staff login เพราะเขียน audit); staff = พนักงาน active role `staff` ตัวแรกที่ query ได้

- [ ] **Step 1: สำรอง git** — `git tag -a backup/before-customer-web -m "ก่อนทำเว็บลูกค้า customer-web" 723c731`; `git archive --format=zip -o C:/D_Drive/salon-crm-backups/salon-crm-before-customer-web-723c731.zip backup/before-customer-web`
- [ ] **Step 2: dump Neon ทุกตาราง** เป็น JSON (อ่านอย่างเดียว: `SET default_transaction_read_only = on`; ทุกตารางใน schema `public` → `{ table: rows[] }`; คอลัมน์ `bytea` ของ `photos` แปลงเป็น base64) ไปที่ `C:/D_Drive/salon-crm-backups/neon-data-before-customer-web-2026-12-08.json`; ตรวจว่าจำนวนแถว `customers`, `appointments`, `photos` ในไฟล์ตรงกับ `SELECT count(*)`
- [ ] **Step 3: บันทึกแถวที่ 17** ใน `docs/BACKUPS.md`: 8 ธ.ค. 2026, tag `backup/before-customer-web`, commit `723c731`, zip + JSON ข้างบน, สถานะ "เหมือนข้อ 16 (push แล้ว) + เอกสารออกแบบและแผน customer-web — ก่อนเพิ่มคอลัมน์ใน Neon และทำเว็บลูกค้า"
- [ ] **Step 4: เขียน harness** + เทสต์ `test('harness: cleanup leaves no test customers', …)` — สร้างลูกค้า `0990000300` แล้ว `cleanup()` → `SELECT count(*) FROM customers WHERE phone = ANY($1)` = 0
- [ ] **Step 5: รัน** `node --test server/test/customer-web.test.js` (ใน `server/`) — Expected: 1 pass
- [ ] **Step 6: Commit** `docs/BACKUPS.md`, `server/test/customer-web.test.js` — `chore: backup point and test harness for customer-web`

---

### Task 1: Migration — ช่องลูกค้าใหม่, หมายเหตุนัด, นัดหลายบริการ (รันบน Neon)

**Files:**
- Create: `server/src/db/migrations/2026-12-08-customer-web.sql`
- Modify: `server/src/db/schema.sql` (ตาราง `customers` บรรทัด 23–34, `appointments` 147–154 + ตารางใหม่ต่อจากนั้น — ให้ฐานข้อมูลที่สร้างใหม่ในอนาคตตรงกัน)
- Test: `server/test/customer-web.test.js`

**Interfaces:**
- Consumes: harness (Task 0)
- Produces: คอลัมน์ `customers.email, nickname, line_id, facebook, discovery_source, referrer_name, occupation, workplace, subdistrict, district, province, media_consent` (ชนิดตาม spec 4.3); unique index `customers_email_lower_uniq ON customers (LOWER(email))`; `appointments.note TEXT`; ตาราง `appointment_services (appointment_id INT REFERENCES appointments ON DELETE CASCADE, service_id INT REFERENCES services, PRIMARY KEY (appointment_id, service_id))`

- [ ] **Step 1: เขียนเทสต์ที่ fail** (ทั้งหมดใน `inTx`)
  - `test('email is unique ignoring case', …)`: สร้างลูกค้าทดสอบ 2 คน, UPDATE คนแรก email `'mali@test.invalid'`, คนที่สอง `'MALI@test.invalid'` → reject `code === '23505'`
  - `test('media_consent only accepts known values', …)`: UPDATE เป็น `'public'` → reject `code === '23514'`
  - `test('appointment_services cascades on delete', …)`: สร้างลูกค้า + 2 บริการใหม่ + นัด + 2 แถว `appointment_services`, DELETE นัด → เหลือ 0
- [ ] **Step 2: รัน** — Expected: FAIL (column "email" does not exist)
- [ ] **Step 3: เขียน migration** ใช้ `ADD COLUMN IF NOT EXISTS` / `CREATE TABLE IF NOT EXISTS` / `CREATE UNIQUE INDEX IF NOT EXISTS` / CHECK ผ่าน `DO $$ … $$` ที่ตรวจชื่อ constraint ก่อนเพิ่ม เพื่อรันซ้ำได้; ห่อทั้งไฟล์ด้วย `BEGIN; … COMMIT;`; ปิดท้ายด้วย backfill:

```sql
INSERT INTO appointment_services (appointment_id, service_id)
SELECT appointment_id, service_id FROM appointments WHERE service_id IS NOT NULL
ON CONFLICT DO NOTHING;
```
แล้วใส่นิยามเดียวกันใน `schema.sql` (ทำเครื่องหมาย `-- [EXT] customer-web (2026-12-08)`)
- [ ] **Step 4: รัน migration บน Neon** (ต้องมี dump จาก Task 0 Step 2 แล้ว) — `cd server && node src/db/apply-migration.js src/db/migrations/2026-12-08-customer-web.sql` — Expected: `Applied …`; รันซ้ำอีกครั้งต้องไม่ error; `SELECT count(*) FROM appointment_services` = จำนวนนัดที่มี `service_id`
- [ ] **Step 5: รัน** `node --test server/test/customer-web.test.js` — Expected: PASS ทั้งหมด; และเทสต์เดิมที่ต่อ Neon แบบไม่ล้างข้อมูล: `node --test test/allergy.test.js test/birthday.test.js test/booked.test.js` ใน `server/` — Expected: PASS (ยืนยันว่า migration ไม่ทำของเดิมพัง)
- [ ] **Step 6: บันทึก** ในตาราง "การเปลี่ยนแปลงข้อมูลใน Neon" ของ `docs/BACKUPS.md`: วันที่, ไฟล์ migration, "เพิ่มคอลัมน์/ตาราง ไม่ลบข้อมูล", ไฟล์ dump ที่ใช้ย้อนกลับ
- [ ] **Step 7: Commit** — `feat(db): customer-web columns, appointment note and services`

---

### Task 2: แปลงคำตอบสุขภาพเป็นข้อความประวัติแพ้

**Files:**
- Create: `server/src/lib/health-answers.js`
- Test: `server/test/health-answers.test.js` (ไม่ใช้ฐานข้อมูล)

**Interfaces:**
- Produces: `healthToAllergies(h: { chemical_allergy?: 'yes'|'no'|null, chemical_details?: string, product_allergy?: 'yes'|'no'|null, product_details?: string, service_allergies?: string[], conditions?: string } | null | undefined) -> string | null` — บรรทัดคั่นด้วย `\n`, ผลลัพธ์ผ่าน `normalizeAllergies()`; และ `healthSchema` (zod object ของรูปข้างบน, ทุกช่อง optional, details/conditions ≤ 500, `service_allergies` ≤ 20 รายการ)

- [ ] **Step 1: เขียนเทสต์ที่ fail**

```js
assert.equal(healthToAllergies({ chemical_allergy: 'yes', chemical_details: 'แพ้ PPD' }), 'แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี): แพ้ PPD');
assert.equal(healthToAllergies({ chemical_allergy: 'yes' }), 'แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี): ไม่ระบุ');
assert.equal(healthToAllergies({ product_allergy: 'yes', product_details: ' แชมพู A ' }), 'แพ้ผลิตภัณฑ์: แชมพู A');
assert.equal(healthToAllergies({ service_allergies: ['ต่อขนตา', 'ไม่เคยแพ้', 'แวกซ์ขน', 'ไม่เคยรับบริการ'] }), 'แพ้จากบริการ: ต่อขนตา, แวกซ์ขน');
assert.equal(healthToAllergies({ conditions: 'ตั้งครรภ์' }), 'โรคประจำตัว/ข้อควรระวัง: ตั้งครรภ์');
assert.equal(healthToAllergies({ chemical_allergy: 'no', chemical_details: 'แพ้ PPD', product_allergy: 'no', service_allergies: ['ไม่เคยแพ้'], conditions: '  ' }), null);
assert.equal(healthToAllergies(undefined), null);
// หลายข้อ: เรียงตาม เคมี → ผลิตภัณฑ์ → บริการ → โรคประจำตัว คั่นด้วย \n
assert.equal(healthToAllergies({ chemical_allergy: 'yes', conditions: 'หอบหืด' }), 'แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี): ไม่ระบุ\nโรคประจำตัว/ข้อควรระวัง: หอบหืด');
```
- [ ] **Step 2: รัน** `node --test server/test/health-answers.test.js` — Expected: FAIL (module not found)
- [ ] **Step 3: เขียน `healthToAllergies` และ `healthSchema`**
- [ ] **Step 4: รัน** — Expected: PASS
- [ ] **Step 5: Commit** — `feat: convert registration health answers to allergy notes`

---

### Task 3: สมัครสมาชิกด้วยช่องใหม่ + เข้าสู่ระบบด้วยเบอร์หรืออีเมล

**Files:**
- Modify: `server/src/modules/auth.js` (`registerSchema` บรรทัด 61–69, `/customer/register` 71–94, `/customer/login` 96–105)
- Create: `server/src/lib/customer-fields.js`
- Test: `server/test/customer-web.test.js`

**Interfaces:**
- Consumes: `healthToAllergies`, `healthSchema` (Task 2)
- Produces (`customer-fields.js`):
  - `PROFILE_FIELDS: string[]` = `['email','nickname','line_id','facebook','discovery_source','referrer_name','occupation','workplace','subdistrict','district','province','media_consent']`
  - `profileFieldsSchema` — zod object ของ `PROFILE_FIELDS` ทุกช่อง `.optional().nullable()`; `email` = `z.string().trim().toLowerCase().email().max(255)`; `media_consent` = `z.enum(['review','anonymous','none'])`; ช่องข้อความอื่นตามความยาวใน spec 4.3; สตริงว่างหลัง trim → `null`
  - `assertEmailFree(db, email: string|null, exceptCustomerId?: number) -> Promise<void>` — throw `conflict('อีเมลนี้ถูกใช้แล้ว')` ถ้ามีลูกค้าอื่นใช้ `LOWER(email)` นี้
- Produces (API): `POST /api/auth/customer/register` body = ช่องเดิม + `profileFieldsSchema` + `health?: healthSchema`; `allergies` ที่บันทึก = `healthToAllergies(health)` ถ้าส่ง `health` มา ไม่งั้น `normalizeAllergies(allergies)` (เดิม). `POST /api/auth/customer/login` body = `{ identifier: string, password }` หรือ `{ phone: string, password }`

- [ ] **Step 1: เขียนเทสต์ที่ fail**
  - `test('register stores new fields and health as allergies', …)`: POST register `{ customer_name: 'มะลิ ใจงาม', phone: '0990000301', password: '123456', email: '  Mali@Test.invalid ', nickname: 'ลิ', line_id: 'mali', media_consent: 'anonymous', province: 'กรุงเทพฯ', pdpa_consent: true, health: { chemical_allergy: 'yes', chemical_details: 'แพ้ PPD' } }` → 201; แถวในฐานข้อมูลมี `email === 'mali@test.invalid'`, `nickname === 'ลิ'`, `media_consent === 'anonymous'`, `allergies === 'แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี): แพ้ PPD'`
  - `test('register rejects password shorter than 6', …)`: เบอร์ `0990000302`, `password: '12345'` → 400
  - `test('register rejects email used by another customer', …)`: `makeCustomer({ phone: '0990000303', email: 'taken@test.invalid' })` แล้วสมัครเบอร์ `0990000304` ด้วย `'TAKEN@test.invalid'` → 409, `body.error.message === 'อีเมลนี้ถูกใช้แล้ว'`
  - `test('walk-in registering with a taken email changes nothing', …)`: มี `taken@test.invalid` (เบอร์ `0990000303`) + walk-in `makeCustomer({ phone: '0990000305', name: 'วอล์กอิน ทดสอบ' })` (ไม่มีรหัส); สมัครเบอร์ `0990000305` ด้วย `'taken@test.invalid'` → 409; แถว walk-in ยัง `password_hash IS NULL` และ `customer_name === 'วอล์กอิน ทดสอบ'`
  - `test('walk-in registering fills the existing row', …)`: สมัครเบอร์ `0990000305` ด้วย `'walkin@test.invalid'` → 201, `user.sub` = id ของแถว walk-in เดิม, email ถูกบันทึก
  - `test('login by email ignores case and spaces', …)`: `makeCustomer({ phone: '0990000306', password: 'secret1', email: 'login@test.invalid' })`; POST login `{ identifier: ' LOGIN@Test.invalid ', password: 'secret1' }` → 200 มี `accessToken`, `user.sub` = id นั้น
  - `test('login by phone via identifier and legacy phone field', …)`: `{ identifier: '0990000306', password: 'secret1' }` และ `{ phone: '0990000306', password: 'secret1' }` → 200 ทั้งคู่
  - `test('login with unknown email fails', …)`: `{ identifier: 'nobody@test.invalid', password: 'secret1' }` → 401 ข้อความ `'เบอร์โทร/อีเมลหรือรหัสผ่านไม่ถูกต้อง'`
- [ ] **Step 2: รัน** — Expected: FAIL
- [ ] **Step 3: เขียน `customer-fields.js` แล้วแก้ register/login** — register: เรียก `assertEmailFree` ภายใน transaction เดิม **ก่อน** UPDATE/INSERT; INSERT/UPDATE ใส่ทุกช่องใน `PROFILE_FIELDS`. login: `identifier ?? phone`; มี `@` → `WHERE LOWER(email) = LOWER(btrim($1))` ไม่งั้น `WHERE phone = btrim($1)`; ข้อความผิดพลาดใหม่ตามเทสต์
- [ ] **Step 4: รัน** `node --test server/test/customer-web.test.js` — Expected: PASS
- [ ] **Step 5: Commit** — `feat(auth): customer sign-up fields and login by phone or email`

---

### Task 4: `/api/me` และฝั่งพนักงานเห็น/ค้นช่องใหม่

**Files:**
- Modify: `server/src/modules/customers.js` (`PUBLIC_COLS` บรรทัด 19, ค้นหา 50–59, `meRouter.put('/')` 179–190)
- Test: `server/test/customer-web.test.js`

**Interfaces:**
- Consumes: `PROFILE_FIELDS`, `profileFieldsSchema`, `assertEmailFree` (Task 3)
- Produces: `GET /api/me` และ `GET /api/customers/:id` คืนทุกช่องใน `PROFILE_FIELDS`; `PUT /api/me` รับ `profileFieldsSchema` เพิ่ม — **ช่องใหม่ที่ไม่ได้ส่ง (undefined) = ไม่เปลี่ยน, ส่ง `null` = ล้าง**; ช่องเดิม (`customer_name`, `dob`, `address`, `allergies`) ทำงานเหมือนเดิม; `GET /api/customers?q=` ค้นด้วย `email ILIKE q || '%'` ได้

- [ ] **Step 1: เขียนเทสต์ที่ fail**
  - `test('me returns and updates new fields', …)`: `makeCustomer({ phone: '0990000307' })`; PUT `/api/me` `{ customer_name: 'ทดสอบ เว็บ', nickname: 'หญิง', email: 'Ying@Test.invalid' }` → 200; GET `/api/me` ได้ `nickname === 'หญิง'`, `email === 'ying@test.invalid'`
  - `test('legacy profile update keeps new fields', …)`: หลังตั้ง nickname/email แล้ว PUT `{ customer_name: 'ทดสอบ เว็บ', address: 'บ้าน' }` → nickname และ email ยังอยู่
  - `test('me rejects email used by another customer', …)`: `makeCustomer({ phone: '0990000308', email: 'other@test.invalid' })`; PUT ของลูกค้า `0990000307` ด้วย `'OTHER@test.invalid'` → 409
  - `test('staff search finds customer by email', …)`: `makeCustomer({ phone: '0990000309', email: 'wipa-search@test.invalid' })`; GET `/api/customers?q=wipa-search@` ด้วย `staffAuth()` → มี id นั้น
- [ ] **Step 2: รัน** — Expected: FAIL
- [ ] **Step 3: แก้ `PUBLIC_COLS` / PUT / ค้นหา** — PUT สร้าง `SET` เฉพาะ key ใน `PROFILE_FIELDS` ที่ `!== undefined`
- [ ] **Step 4: รัน** `node --test server/test/customer-web.test.js` — Expected: PASS ทั้งไฟล์
- [ ] **Step 5: Commit** — `feat(customers): profile fields in /me and staff search by email`

---

### Task 5: `GET /api/public/catalog`

**Files:**
- Create: `server/src/modules/public.js`, `server/src/lib/stylists.js`
- Modify: `server/src/app.js` (mount ก่อน `app.use('/api', optionalAuth)`: `app.use('/api/public', publicRouter)`)
- Test: `server/test/customer-web.test.js`

**Interfaces:**
- Produces: `listStylists(db) -> Promise<Array<{ staff_id: number, staff_name: string }>>` — `is_active` และ role `staff` หรือ `admin`, เรียง role `staff` ก่อน (ตาม `staff_id`), `admin` ท้ายสุด
- Produces: `popularServiceIds(db, limit = 3) -> Promise<number[]>` — นับ `appointment_services` ของนัดที่ไม่ใช่ `CANCELLED` และ `appointment_time >= NOW() - INTERVAL '90 days'`, มากไปน้อย (เสมอกัน → `service_id` น้อยก่อน); ไม่ครบ → เติม `service_id` น้อยสุดที่ยังไม่อยู่ในรายการ
- Produces: `buildCatalog(db) -> Promise<Catalog>` (ใน `public.js`, ใช้ทั้ง router และเทสต์); `GET /api/public/catalog` → `{ shop: { name, open, close }, service_categories, services, popular_service_ids, vouchers, products, stylists }` ช่องตาม spec 4.4 เท่านั้น; header `Cache-Control: public, max-age=60`

- [ ] **Step 1: เขียนเทสต์ที่ fail**
  - `test('catalog has no private fields', …)`: GET ไม่ต้องล็อกอิน → 200; ทุก `products[i]` ไม่มี key `cost_price`, `current_stock`, `barcode` และ `price > 0`; ทุก `stylists[i]` keys deepEqual `['staff_id','staff_name']`; header `cache-control` มี `max-age=60`
  - `test('stylists are staff then owner, no manager', …)` (`inTx`): `listStylists(db)` ไม่มี id ของ role `manager`; มีครบทุก id ที่ active role `staff` และ `admin`; ส่วน `staff` เรียง `staff_id` จากน้อยไปมาก และทุก `admin` อยู่หลังทุก `staff`
  - `test('inactive staff are hidden', …)` (`inTx`): UPDATE พนักงาน role `staff` คนแรก `is_active=false` → ไม่อยู่ใน `listStylists(db)`
  - `test('popular services follow recent bookings', …)` (`inTx`): `DELETE FROM appointment_services`; สร้างบริการใหม่ s1–s4 + ลูกค้าทดสอบ; นัด PENDING ภายใน 90 วัน: s4 ×3, s2 ×2, s3 ×1 และ s1 ×5 แต่ `CANCELLED` (แต่ละนัดมีแถว `appointment_services`) → `popularServiceIds(db)` deepEqual `[s4, s2, s3]`
  - `test('popular services fill up when bookings are few', …)` (`inTx`): `DELETE FROM appointment_services` → deepEqual 3 `service_id` น้อยสุดจาก `SELECT service_id FROM services ORDER BY service_id LIMIT 3`
  - `test('categories only include those with services', …)` (`inTx`): INSERT หมวดใหม่ที่ไม่มีบริการ → ไม่อยู่ใน `(await buildCatalog(db)).service_categories`
- [ ] **Step 2: รัน** — Expected: FAIL (404)
- [ ] **Step 3: เขียน `stylists.js`, `public.js`, mount ใน `app.js`**
- [ ] **Step 4: รัน** — Expected: PASS
- [ ] **Step 5: Commit** — `feat(api): public catalog for the customer website`

---

### Task 6: นัดหลายบริการ, เลือกช่าง, หมายเหตุ, กันจองซ้ำ

**Files:**
- Create: `server/src/lib/appointment-services.js`
- Modify: `server/src/modules/customers.js` (`meRouter` appointments บรรทัด 192–213), `server/src/modules/booking.js` (staff GET/POST appointments บรรทัด 201–228)
- Test: `server/test/customer-web.test.js`

**Interfaces:**
- Consumes: `listStylists` (Task 5)
- Produces: `saveAppointmentServices(db, appointmentId: number, serviceIds: number[]) -> Promise<void>`; `SERVICES_SQL: string` — นิพจน์ SELECT (ใช้ alias `a` ของ appointments) คืน `services` เป็น JSON array ชื่อบริการ เรียงบริการแรก (`= a.service_id`) ก่อนแล้วตาม `service_id`; ว่าง → `[]`
- Produces (API): `POST /api/me/appointments` body `{ service_ids?: number[] (1–10, ไม่ซ้ำ), service_id?: number, staff_id?: number|null, note?: string|null (≤500), appointment_time }` — ต้องมีอย่างน้อยหนึ่งใน `service_ids`/`service_id`; `appointments.service_id = service_ids[0]`; ทั้งหมดอยู่ใน transaction เดียว; `GET /api/me/appointments` และ `GET /api/appointments` เพิ่ม `services`, `note`; staff `POST /api/appointments` บันทึก `appointment_services` ด้วยเมื่อมี `service_id`

- [ ] **Step 1: เขียนเทสต์ที่ fail** (เวลา = พรุ่งนี้ 11:00 เวลาไทย สร้างจาก helper ในไฟล์)
  (ข้อมูลอ้างอิง: `[a, b]` = 2 แถวแรกของ `SELECT service_id, service_name FROM services ORDER BY service_id`; `stylistId` = id role `staff` แรกจาก `listStylists`; `ownerId` = id role `admin` ที่ active; `managerId` = id role `manager` ที่ active — ไม่มี → `t.skip()`; ลูกค้า = `makeCustomer({ phone: '0990000301' })`)
  - `test('customer books several services with stylist and note', …)`: POST `{ service_ids: [a, b], staff_id: stylistId, note: 'ขอช่างคนนี้ค่ะ', appointment_time }` → 201; GET `/api/me/appointments` แถวนั้นมี `services` deepEqual `[ชื่อ a, ชื่อ b]`, `note === 'ขอช่างคนนี้ค่ะ'`, `status === 'PENDING'`, `service_id === a`
  - `test('legacy single service_id still works', …)`: `{ service_id: a, appointment_time }` → 201 และ `services` deepEqual `[ชื่อ a]`
  - `test('owner can be chosen, manager cannot', …)`: `staff_id: ownerId` → 201; `staff_id: managerId` (เวลาอื่น) → 400 ข้อความ `'เลือกช่างไม่ถูกต้อง'`
  - `test('unknown service is rejected', …)`: `service_ids: [max(service_id) + 1000]` → 400 ข้อความ `'ไม่พบบริการที่เลือก'`
  - `test('same time twice is rejected', …)`: จองซ้ำเวลาเดิม → 409 `'มีนัดเวลานี้อยู่แล้ว'`; ยกเลิกนัดแรก (`POST /api/me/appointments/:id/cancel`) แล้วจองใหม่ได้ (201)
  - `test('staff list shows services and note', …)`: GET `/api/appointments?date=<พรุ่งนี้>` ด้วย `staffAuth()` → แถวที่ `appointment_id` ตรงมี `services` และ `note`
  - `test('staff-created appointment fills appointment_services', …)`: staff POST `{ customer_id: <ลูกค้าทดสอบ>, service_id: a, appointment_time }` → `SELECT count(*) FROM appointment_services WHERE appointment_id = <id>` = 1
- [ ] **Step 2: รัน** — Expected: FAIL
- [ ] **Step 3: เขียน helper และแก้ endpoint** — ตรวจ: เวลาอนาคต + `withinShopHours` (เดิม), บริการมีจริงครบทุกตัว, `staff_id` อยู่ใน `listStylists`, ซ้ำเวลา (`status IN ('PENDING','CONFIRMED')`)
- [ ] **Step 4: รัน** `node --test server/test/customer-web.test.js server/test/health-answers.test.js` — Expected: PASS; และ `node --test test/booked.test.js` ใน `server/` ยังผ่าน (เปิดโต๊ะจากนัด)
- [ ] **Step 5: Commit** — `feat(appointments): several services, stylist choice, note, no double booking`

---

### Task 7: เว็บพนักงานแสดงข้อมูลใหม่

**Files:**
- Modify: `web/src/pages/staff/CustomerProfile.jsx` (ส่วนแสดงข้อมูล ~บรรทัด 20–60), `web/src/pages/staff/Appointments.jsx` (บรรทัด 68 และ modal รายละเอียดถ้ามี)

**Interfaces:**
- Consumes: ช่องจาก Task 4 (`GET /api/customers/:id`), `services`/`note` จาก Task 6

- [ ] **Step 1: โปรไฟล์ลูกค้า** — แสดงเฉพาะช่องที่มีค่า: ชื่อเล่น, อีเมล, LINE, Facebook, อาชีพ, ที่ทำงาน/สถานศึกษา, ที่อยู่เต็ม (`address`, `subdistrict`, `district`, `province` ต่อกันด้วย ", "), รู้จักร้านจาก, ผู้แนะนำ; ป้ายการยินยอมลงรูป: `review` → "ลงรูปเห็นหน้าได้ (ส่งให้ลูกค้าดูก่อน)", `anonymous` → "ลงรูปได้แบบไม่เห็นหน้า", `none` → "ไม่อนุญาตให้ลงรูป" (สีแดง), ไม่มีค่า → "ยังไม่ได้ระบุเรื่องลงรูป"; ฟอร์มแก้ไขของพนักงานยังแก้เฉพาะช่องเดิม
- [ ] **Step 2: หน้านัดหมาย** — คอลัมน์บริการแสดง `a.services.join(', ')` (ว่าง → `a.service_name || '-'`); ถ้ามี `a.note` แสดงบรรทัดเล็กสีเทา `📝 <note>` ใต้บริการ
- [ ] **Step 3: ตรวจ** `npm --prefix web run build` — Expected: build สำเร็จไม่มี error
- [ ] **Step 4: Commit** — `feat(web): staff sees customer-web fields, booked services and notes`

---

### Task 8: โครง `customer-web/` + ตัวเรียก API

**Files:**
- Create: `customer-web/` (คัดลอกทุกไฟล์จาก `C:\Users\Asus\AppData\Local\Temp\claude\s\412329031431\scratchpad\friend-repo\my88-salon` ยกเว้น `.git`; ถ้าโฟลเดอร์นี้หายให้ clone `https://github.com/Mel9n/my88-salon` ที่ commit `1b43b46` ใหม่), `customer-web/config.js`, `customer-web/api-client.js`, `customer-web/catalog.js`, `customer-web/dev-server.mjs`, `customer-web/.vercelignore`, `customer-web/README.md`
- Move: `*.md` ของเพื่อนทั้งหมดใน `customer-web/` → `customer-web/_original-docs/`
- Modify: `package.json` (ราก: `"dev:customer": "node customer-web/dev-server.mjs"`), `server/src/config.js` (default `CORS_ORIGINS` = `'http://localhost:5173,http://localhost:5174'`), `server/.env.example` (`CORS_ORIGINS` เพิ่ม `http://localhost:5174`), `customer-web/navbar.js`, ทุก `*.html` (เพิ่ม `<script src="config.js"></script><script src="api-client.js"></script>` ก่อน `navbar.js`)

**Interfaces:**
- Produces (`config.js`): `window.SALON_API_URL: string` — hostname `localhost`/`127.0.0.1`/`10.*`/`192.168.*`/`172.16–31.*` → `` `http://${location.hostname}:4000` ``; อื่น ๆ → ค่าคงที่ `PRODUCTION_API_URL` ในไฟล์ (เว้นว่างไว้ ใส่ตอน deploy = URL Render เดียวกับ `VITE_API_URL` ของเว็บพนักงาน; ถ้าว่างบนโดเมนจริง `api()` throw `'ยังไม่ได้ตั้งค่าที่อยู่ระบบหลังบ้าน'`)
- Produces (`api-client.js`, `window.SalonApi`):
  - `api(path: string, opts?: { method?: string, body?: object, auth?: boolean }) -> Promise<any>` — `${SALON_API_URL}/api${path}`; แนบ Bearer เมื่อมี token; 401 → `POST /auth/refresh` ครั้งเดียว (ใช้ promise เดียวกันถ้าหลาย request พร้อมกัน) แล้วลองใหม่; refresh ไม่ผ่าน → `clearSession()` + ไป `login.html?next=<path+query ปัจจุบัน>`; error → throw `Error(message)` ที่มี `.code`, `.status`; network error → `Error('เชื่อมต่อระบบไม่ได้ ลองใหม่อีกครั้ง')`
  - `saveSession({ accessToken, refreshToken, user })`, `clearSession()`, `currentUser() -> { sub, name } | null`, `isLoggedIn() -> boolean` — key `localStorage['salon.customer.auth']`
  - `requireLogin() -> boolean` — ไม่ล็อกอิน → redirect `login.html?next=…` และคืน `false`
  - `logout() -> Promise<void>` — `POST /auth/logout { refreshToken }` (ไม่สน error) → `clearSession()` → `index.html`
  - `safeNext(next: string|null) -> string` — รับเฉพาะชื่อไฟล์ `.html` ในเว็บเดียวกัน (ไม่มี `//`, ไม่มี `:`) ไม่งั้นคืน `'account.html'`
- Produces (`catalog.js`, `window.SalonCatalog`): `load() -> Promise<Catalog>` (เรียก `/public/catalog` ครั้งเดียวต่อหน้า), `baht(n) -> '฿1,500'`, `minutes(n) -> '120 นาที'`, `renderLoadError(container: Element, retry: () => void)` — แสดง "โหลดข้อมูลไม่สำเร็จ" + ปุ่ม "ลองใหม่" ด้วย class ปุ่มเดิมของเพื่อน (`outline-button`)
- Produces (`dev-server.mjs`): เสิร์ฟไฟล์ใน `customer-web/` ที่พอร์ต `process.env.CUSTOMER_WEB_PORT || 5174`, `/` → `index.html`, กัน path traversal (resolve แล้วต้องอยู่ใต้โฟลเดอร์), content-type ตามนามสกุล (html, css, js, mjs, json, png, jpg, svg, woff2), ไม่มี dependency
- `.vercelignore`: `dev-server.mjs`, `_original-docs`, `README.md`

- [ ] **Step 1: คัดลอกไฟล์ + ย้าย `.md`** — ตรวจ `ls customer-web/*.html | wc -l` = 17
- [ ] **Step 2: เขียน `config.js`, `api-client.js`, `catalog.js`, `dev-server.mjs`, `.vercelignore`**
- [ ] **Step 3: `navbar.js`** — แทนการอ่าน `my88Login`/`my88.local.profile`/`my88Profile` ด้วย `SalonApi.currentUser()`; ปุ่มออกจากระบบเรียก `SalonApi.logout()`; ชื่อที่แสดง = `user.name`
- [ ] **Step 4: README** (`customer-web/README.md`) — ที่มา (repo เพื่อน + commit), รันในเครื่อง (`npm run dev:server` + `npm run dev:customer` → http://localhost:5174), deploy (spec 4.8 + ตั้ง `PRODUCTION_API_URL`)
- [ ] **Step 5: ตรวจ** — รัน `npm run dev:server` และ `npm run dev:customer`; `curl -s localhost:5174/ | head -5` ได้ HTML; `curl -s localhost:5174/../server/.env` ต้องได้ 404; เปิด http://localhost:5174 ใน browser: navbar ไม่มี error ใน console; ทดสอบ Review Focus 1 ภายหลังใน Task 9
- [ ] **Step 6: Commit** — `feat(customer-web): import MY88 design with API client and dev server`

---

### Task 9: สมัครสมาชิก + เข้าสู่ระบบ

**Files:**
- Modify: `customer-web/register.html`, `customer-web/registration-ui.js`, `customer-web/login.html`, `customer-web/i18n.js` (เฉพาะคีย์ข้อความใหม่)
- Delete: `customer-web/local-auth.js` (ย้าย handler ปุ่ม "แสดงรหัสผ่าน" `[data-password-toggle]` ไปไว้ใน `api-client.js` ก่อนลบ)

**Interfaces:**
- Consumes: `SalonApi.api/saveSession/safeNext/isLoggedIn` (Task 8); register/login API (Task 3)

- [ ] **Step 1: register.html** — ลบ `.form-note` "บัญชีนี้ใช้ได้เฉพาะบนอุปกรณ์นี้…" และข้อความ "ข้อมูลที่กรอกในช่องนี้จะไม่…" (แทนด้วย "ร้านเก็บข้อมูลนี้ไว้เพื่อความปลอดภัยของคุณระหว่างรับบริการ ตามนโยบายคุ้มครองข้อมูลส่วนบุคคล"); label "รหัสผ่านสำหรับอุปกรณ์นี้" → "รหัสผ่าน"; `minlength="8"` → `"6"` ทั้งสองช่อง; checkbox consent → "ยินยอมให้ร้านเก็บและใช้ข้อมูลส่วนบุคคลตามนโยบาย PDPA"; ปุ่ม submit "บันทึกบัญชีในอุปกรณ์" → "สมัครสมาชิก"; ลบ script `local-data.js`, `local-auth.js`
- [ ] **Step 2: registration-ui.js** — submit: ตรวจรหัสสองช่องตรงกัน ("รหัสผ่านทั้งสองช่องไม่ตรงกัน"); วันเกิด: ช่องใดช่องหนึ่งมีค่า → ต้องครบ 3 ช่องและเป็นวันจริง ("กรุณากรอกวันเกิดให้ครบ วัน เดือน ปี ค.ศ.") → `dob = 'YYYY-MM-DD'`; `customer_name = first.trim() + ' ' + last.trim()`; `occupation` = ค่าใน select หรือ `occupationOther` ถ้าเลือก "อื่น ๆ"; map ชื่อช่องฟอร์ม → API: `lineId→line_id`, `discovery→discovery_source`, `referrer→referrer_name`, `mediaConsent→media_consent`; `health = { chemical_allergy, chemical_details, product_allergy, product_details, service_allergies: [...checked], conditions: health }`; `pdpa_consent: true`; สำเร็จ → `saveSession` → `location = safeNext(next)`; error → แสดง `message` ในช่อง status เดิมของฟอร์ม และปุ่มกลับมากดได้
- [ ] **Step 3: login.html** — ลบ `.demo-notice`; label "อีเมล" → "เบอร์โทรหรืออีเมล", input `type="text"` `autocomplete="username"` placeholder "08xxxxxxxx หรือ name@example.com"; เพิ่มบรรทัด "ลืมรหัสผ่าน? ติดต่อร้านเพื่อตั้งรหัสใหม่" พร้อมลิงก์ `tel:0992399535` และ LINE เดิม; script inline/ไฟล์ใหม่ส่ง `{ identifier, password }` → `saveSession` → `safeNext(next)`; ถ้าเปิดหน้านี้ตอนล็อกอินอยู่แล้ว → ไป `account.html`
- [ ] **Step 4: ตรวจในเครื่อง** (`npm run dev:server` + `npm run dev:customer`; บัญชีทดสอบใช้เบอร์ `0990000350`–`0990000399` + อีเมล `@test.invalid` และลบทิ้งหลังตรวจด้วย `cleanup()` ของ harness หรือ SQL เดียวกัน): สมัครด้วยเบอร์ใหม่ + อีเมล → ไป account; ออกจากระบบ → ล็อกอินด้วยอีเมลตัวพิมพ์ใหญ่ → สำเร็จ; ล็อกอินด้วยเบอร์ → สำเร็จ; รหัส 5 ตัว → ฟอร์มไม่ส่ง; Review Focus 1: รัน server ด้วย `ACCESS_TOKEN_TTL=20s` ล็อกอิน รอ 30 วินาที แล้วเปิดหน้า account → ข้อมูลโหลดได้โดยไม่เด้งไป login
- [ ] **Step 5: Commit** — `feat(customer-web): real sign-up and login`

---

### Task 10: จองคิว

**Files:**
- Modify: `customer-web/booking.html`, `customer-web/booking-motion.js`, `customer-web/booking-summary.html`, `customer-web/booking-confirmation.js`
- Delete: `customer-web/booking-catalog.js`

**Interfaces:**
- Consumes: `SalonApi.requireLogin/currentUser/api`, `SalonCatalog.load/baht/minutes/renderLoadError` (Task 8); `GET /api/me`, `POST /api/me/appointments` (Task 6)
- Produces: ข้อมูลส่งต่อระหว่าง booking → booking-summary ผ่าน `sessionStorage['salon.booking.draft']` = `{ service_ids: number[], staff_id: number|null, date: 'YYYY-MM-DD', time: 'HH:MM', note: string }`

- [ ] **Step 1: booking.html / booking-motion.js** — ต้นหน้า `if (!SalonApi.requireLogin()) return`; ช่องชื่อ/อีเมลเติมจาก `GET /api/me` (readonly; ไม่มีอีเมล → แสดงเบอร์แทน); ลบการ์ดบริการ 13 ใบที่เขียนตายตัว สร้างใหม่จาก `catalog.services` ด้วยโครง `label.booking-service-card` เดิม (ชื่อ, `baht(price)`, `minutes(duration_minutes)`, `value = service_id`); ติ๊กล่วงหน้าจาก `?service=1,4`; dropdown ช่าง = "ไม่ระบุช่าง" + `catalog.stylists`, ตั้งค่าจาก `?stylist=<staff_id>`; ช่องเวลา = ทุก 30 นาทีจาก `shop.open` ถึงก่อน `shop.close`; วันที่ `min` = วันนี้; ปุ่ม "ตรวจสอบรายละเอียด" ต้องเลือก ≥ 1 บริการ → เก็บ draft → `booking-summary.html`; โหลด catalog ไม่ได้ → `renderLoadError`
- [ ] **Step 2: booking-summary.html / booking-confirmation.js** — แสดง draft (ชื่อบริการ, ช่าง, วันที่ไทย, เวลา + " น.", หมายเหตุ) + ราคารวมโดยประมาณ (`baht(sum)`) + เวลารวม (`minutes(sum)`) พร้อมหมายเหตุ "ราคาและเวลาเป็นค่าประมาณ ร้านจะยืนยันอีกครั้ง"; ปุ่มยืนยัน → ปิดปุ่ม → `POST /me/appointments { service_ids, staff_id, note, appointment_time: `${date}T${time}:00` }` → สำเร็จ: ล้าง draft, แสดง "ส่งคำขอจองแล้ว รอร้านยืนยัน" + "เลขนัด #<appointment_id>" + ลิงก์ "ดูนัดของฉัน" → `account.html#bookings`; error → แสดงข้อความและเปิดปุ่มคืน; ลบข้อความ "บันทึกไว้ในอุปกรณ์/ยังไม่ได้ส่งถึงร้าน" และ dialog ยกเลิกแบบ local; ไม่มี draft → ส่วน `booking-empty` เดิม
- [ ] **Step 3: ตรวจในเครื่อง** — ยังไม่ล็อกอิน เปิด `booking.html?service=4` → ไป login → กลับมาที่ booking พร้อมติ๊กบริการ 4; จอง 2 บริการ + ช่าง + หมายเหตุ → เห็นเลขนัด; เว็บพนักงานหน้านัดหมายเห็นทั้ง 2 บริการและหมายเหตุ; จองเวลาเดิมซ้ำ → ขึ้น "มีนัดเวลานี้อยู่แล้ว"; ปิด server แล้วเปิด booking → เห็นปุ่มลองใหม่
- [ ] **Step 4: Commit** — `feat(customer-web): booking sends real requests`

---

### Task 11: บัญชีของฉัน

**Files:**
- Modify: `customer-web/account.html`, `customer-web/service-history.js`
- Create: `customer-web/account.js` (แทน `account-local.js`)
- Delete: `customer-web/account-local.js`, `customer-web/service-history-data.js`, `customer-web/local-data.js` (ตรวจ `grep -rn "MY88Data\|local-data.js" customer-web --include=*.html --include=*.js` ไม่เหลือก่อนลบ)

**Interfaces:**
- Consumes: `SalonApi.*` (Task 8); `GET/PUT /api/me` (Task 4), `GET /api/me/appointments`, `POST /api/me/appointments/:id/cancel` (Task 6/เดิม)

- [ ] **Step 1: account.js** — `requireLogin`; `GET /api/me` ครั้งเดียว: sidebar แสดงชื่อ/ชื่อเล่น/เบอร์/อีเมล/LINE; ฟอร์มแก้ไขเดิม (ชื่อ, นามสกุล, ชื่อเล่น, LINE) — ชื่อ/นามสกุลแยกจาก `customer_name` ที่ช่องว่างแรก, บันทึกด้วย `PUT /api/me { customer_name, nickname, line_id }` (ไม่ส่ง dob/address/allergies เดิมถ้าไม่ได้แก้ — ส่งค่าปัจจุบันกลับไปเพื่อไม่ให้ถูกล้าง); "คำขอจองของฉัน" (id `bookings`) จาก `/me/appointments`: วันที่-เวลา, `services.join(' · ')`, ช่าง, ป้ายสถานะไทย (Global Constraints), ปุ่ม "ยกเลิกนัด" เฉพาะ `PENDING`/`CONFIRMED` พร้อม `confirm()`; "คูปองของฉัน" = `me.vouchers` ที่ `usable` (ชื่อ, เครดิตคงเหลือ/จำนวนครั้ง, วันหมดอายุ) ไม่มี → "ยังไม่มีบัตรของขวัญ" + ลิงก์ `gift-voucher.html`; ซ่อน `article` คะแนนสะสม; ปุ่มออกจากระบบ → `SalonApi.logout()`
- [ ] **Step 2: service-history.js** — แหล่งข้อมูล = `me.history` (วันที่ `created_at`, ช่าง `staff_name`, Preset/บริการ `preset_name`, สารเคมี `chemicals`, โน้ต) ส่งเข้าตัวกรอง/การเรียง/dialog เดิม; ประเภทบริการในตัวกรองสร้างจากข้อมูลจริง; ซ่อนปุ่ม `#history-mode`; ลบลิงก์ไป `receipt.html`
- [ ] **Step 3: ตรวจในเครื่อง** — ลูกค้าที่มี Voucher และประวัติทำผมในข้อมูลทดลอง (ให้พนักงานตั้งรหัสใหม่ให้ผ่านเว็บพนักงาน หรือใช้บัญชีที่เจ้าของร้านบอก) เห็นทั้งสองอย่าง; แก้ชื่อเล่นแล้วรีเฟรชยังอยู่ และประวัติแพ้ในเว็บพนักงานไม่หาย; ยกเลิกนัดแล้วสถานะเป็น "ยกเลิกแล้ว"
- [ ] **Step 4: Commit** — `feat(customer-web): account page from real data`

---

### Task 12: หน้าบริการ บัตรของขวัญ ร้านค้า หน้าแรก + ล้างข้อมูลตัวอย่าง

**Files:**
- Modify: `customer-web/index.html`, `customer-web/services.html`, `customer-web/services.js`, `customer-web/service-motion.js` (ถ้าอ้างบริการตายตัว), `customer-web/gift-voucher.html`, `customer-web/gift-packages.html`, `customer-web/gift-packages.js`, `customer-web/store.html`, `customer-web/store-ui.js`, `customer-web/about.html`, `customer-web/line-oa.html`, ทุกไฟล์ที่ลิงก์ไปหน้าที่ถูกลบ
- Delete: `customer-web/stylist-will.html`, `stylist-elena.html`, `stylist-marc.html`, `portfolio.html`, `portfolio.js`, `reviews.js`, `receipt.html`, `receipt-ui.js`, `history-receipt.js`, `store-catalog.json`, รูปใน `assets/` ที่ไม่มีไฟล์ไหนอ้างถึงแล้ว (`team-*.png`, `product-0*.png`, `work-nails.png`, `work-lash.png`, `about-stylist.png` — ตรวจด้วย grep ก่อนลบทีละไฟล์; **เก็บ** `work-hair.png`)

**Interfaces:**
- Consumes: `SalonCatalog.*` (Task 8); `GET /api/public/catalog` (Task 5)

- [ ] **Step 1: services.html / services.js** — "บริการแนะนำ" = `popular_service_ids` (โครงการ์ด recommend เดิม 3 ใบ); ปุ่มกรอง = "ทั้งหมด" + `service_categories` (`data-service-filter = category_id`); การ์ด = `services` (ชื่อ, `baht`, `minutes`), รูปการ์ดทุกใบ = `assets/work-hair.png` (รูปงานผมของเพื่อน; ร้านมีแต่บริการผม); ค้นหาใช้ได้กับชื่อจริง; "+ เลือกบริการ" สะสมรายการที่เลือก แล้วปุ่มไปจอง → `booking.html?service=<ids คั่น ,>`
- [ ] **Step 2: gift-voucher.html / gift-packages.html / gift-packages.js** — การ์ด Package of Service = `vouchers` (ชื่อ, `baht(price)`, สรุปสิทธิ์ 3 บรรทัด: "A: เครดิตบริการ ฿3,675", "B: มูลค่ารวม ฿3,745 (รวมเครดิตสินค้า ฿245)", "C: ใช้บริการ 1 ครั้ง (ฟรีบริการราคาสูงสุดในบิล)" — ตัวเลขจากข้อมูลจริง, จำนวนครั้งแสดงทศนิยมตามข้อมูลเช่น 1.5), อายุ "ใช้ได้ <validity_years> ปี"; ลิงก์ `gift-packages.html?voucher=<voucher_id>`; หน้า packages เลือกได้ทีละใบ → สรุป + ข้อความสอบถาม "สนใจบัตรของขวัญ <ชื่อ> ราคา <baht>" + คัดลอก + "ติดต่อร้านเพื่อซื้อ" (LINE/โทรเดิม); ไม่มีปุ่มซื้อ/ชำระเงิน
- [ ] **Step 3: store.html / store-ui.js** — การ์ด = `products` (ชื่อ, `baht(price)` + " / " + unit, หมวด) ไม่มีรูป (ซ่อน `img` ของการ์ด หรือใช้กล่องสีพื้นหลังเดิม); ปุ่มกรอง = "ทั้งหมด" + หมวดจาก `products`; รายการที่สนใจ + ข้อความ + LINE คงเดิม (เก็บรายการที่สนใจใน `sessionStorage` ได้); dialog รายละเอียดแสดงเฉพาะข้อมูลจริง
- [ ] **Step 4: index.html** — ส่วน Service: การ์ดจาก `popular_service_ids` (จำนวนเท่ากับช่องเดิม) ลิงก์ `services.html`; OUR TEAM: การ์ดจาก `stylists` (วงกลมตัวอักษรแรกของชื่อที่ตัดคำว่า "ช่าง"/"คุณ" ออก แทนรูป, ชื่อเต็ม, ปุ่ม "จองกับช่าง" → `booking.html?stylist=<staff_id>`); ลบส่วนรีวิว (`.review-carousel` ทั้ง section) และส่วน Our work; ส่วนสถานที่ร้าน/ติดต่อคงเดิม
- [ ] **Step 5: ลิงก์และข้อความตัวอย่างทั่วเว็บ** — ลบลิงก์ไป `portfolio.html`, `stylist-*.html`, `receipt.html` จาก navbar/footer/about/line-oa/หน้าอื่น (ลิงก์ทีมใน about → `index.html#team` หรือ `booking.html`); ลบ script `reviews.js`, `portfolio.js`, `local-data.js`, `booking-catalog.js` ที่ยังอ้างอยู่
- [ ] **Step 6: ตรวจว่าไม่เหลือข้อมูลตัวอย่าง**

Run: `grep -rnE "ตัวอย่าง|ข้อมูลประกอบ|ข้อความประกอบ|สาธิต|เฉพาะบนอุปกรณ์|สอบถามราคา|สอบถามร้าน|MY88LocalAuth|MY88Data|my88\.local|my88Login|portfolio\.html|stylist-|receipt\.html|วิลล่า|เอลานา|มาร์ก" customer-web --include=*.html --include=*.js`
Expected: ไม่มีผลลัพธ์ (ยกเว้น placeholder ที่เป็นคำแนะนำการกรอกจริง เช่น "เช่น …" — ถ้ามีให้ระบุในรายงาน); และ `grep -rn "src=\|href=" customer-web/*.html` ทุกไฟล์ที่อ้างถึงต้องมีอยู่จริง (เขียน one-liner ตรวจ)
- [ ] **Step 7: ตรวจในเครื่อง** — หน้าบริการ/บัตรของขวัญ/ร้านค้า/หน้าแรก ตรงกับข้อมูลในเว็บพนักงาน; แก้ราคาบริการในเว็บพนักงาน → รีเฟรช (รอ ≤ 60 วินาทีเพราะ cache) เห็นราคาใหม่; กด "จองกับช่าง" → booking เลือกช่างนั้นไว้; ปิด server → ทุกหน้าที่ใช้ catalog ขึ้นปุ่มลองใหม่ (Review Focus 5)
- [ ] **Step 8: Commit** — `feat(customer-web): services, vouchers, store and team from real data; remove sample content`

---

### Task 13: เอกสาร + ตรวจรวม + จุด release

**Files:**
- Modify: `README.md` (ราก: แถวตาราง "customer-web" + หัวข้อรันในเครื่อง/Deploy), `docs/CHANGES-2026-12.md` (หัวข้อใหม่ "เว็บลูกค้า customer-web"), `docs/BACKUPS.md` (แถว release)

- [ ] **Step 1: เอกสาร** — README ราก: `npm run dev:customer` → http://localhost:5174, ขั้นตอน deploy: push → Render deploy server ใหม่เอง, สร้างโปรเจกต์ Vercel root `customer-web` (Framework "Other", ไม่มี build), ตั้ง `PRODUCTION_API_URL`, เพิ่ม URL ของ customer-web ใน `CORS_ORIGINS` บน Render (migration รันบน Neon แล้วใน Task 1); CHANGES: สรุปสิ่งที่เปลี่ยน + เช็กลิสต์เทสในเครื่องจาก spec 4.9
- [ ] **Step 2: ตรวจรวม** — `node --test server/test/customer-web.test.js server/test/health-answers.test.js` PASS; เทสต์เดิมที่ไม่ล้างข้อมูล `node --test test/allergy.test.js test/birthday.test.js test/booked.test.js test/formula.test.js test/history-notes.test.js test/timezone.test.js test/ux.test.js` (ใน `server/`) PASS; `npm --prefix web run build` สำเร็จ; grep ใน Task 12 Step 6 ไม่มีผล
- [ ] **Step 3: จุด release** — commit เอกสาร; `git tag -a release/customer-web -m "เว็บลูกค้า customer-web (ยังไม่ push; Neon migrate แล้ว)"`; `git archive --format=zip -o C:/D_Drive/salon-crm-backups/salon-crm-after-customer-web.zip release/customer-web`; อัปเดตแถวใน BACKUPS.md แล้ว commit
- [ ] **Step 4: ส่งให้เจ้าของร้านเทส** — สรุปวิธีรันในเครื่อง + เช็กลิสต์ spec 4.9 + แจ้งว่ายังไม่ push (Neon มีคอลัมน์ใหม่แล้ว เว็บที่ deploy อยู่ยังใช้ได้ตามปกติ)
