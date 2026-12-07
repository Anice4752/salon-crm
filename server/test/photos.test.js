// รูป Before/After เก็บในฐานข้อมูล (ตาราง photos) เพื่อไม่ให้หายเมื่อ deploy ใหม่
// ใช้ DATABASE_URL ตัวจริง แต่ลบแถวที่เทสต์สร้างทิ้งทุกครั้ง
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { savePhoto } from '../src/lib/photos.js';
import { signAccessToken } from '../src/middleware/auth.js';

const app = createApp();
const created = [];
after(async () => {
  if (created.length) await pool.query('DELETE FROM photos WHERE photo_id = ANY($1::uuid[])', [created]);
  await pool.end();
});

// PNG 1x1 พิกเซล
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const idOf = (url) => url.split('/').pop();

test('savePhoto stores the image and GET /api/photos/:id returns it', async () => {
  const url = await savePhoto({ mimetype: 'image/png', buffer: PNG, originalname: 'a.png' });
  assert.match(url, /^\/api\/photos\/[0-9a-f-]{36}$/);
  created.push(idOf(url));

  const r = await request(app).get(url).buffer(true).parse((res, cb) => {
    const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks)));
  });
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /^image\//);
  assert.match(r.headers['cache-control'], /immutable/);
  assert.ok(r.body.length > 0);
});

test('large photos are shrunk to at most 1280px wide and stored as WebP', async () => {
  const big = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#c08060' } }).jpeg().toBuffer();
  const url = await savePhoto({ mimetype: 'image/jpeg', buffer: big, originalname: 'big.jpg' });
  created.push(idOf(url));
  const { rows: [p] } = await pool.query('SELECT content_type, data, byte_size FROM photos WHERE photo_id=$1', [idOf(url)]);
  assert.equal(p.content_type, 'image/webp');
  assert.equal(p.byte_size, p.data.length);
  const meta = await sharp(p.data).metadata();
  assert.equal(meta.format, 'webp');
  assert.equal(meta.width, 1280);
  assert.equal(meta.height, 853);
});

test('phone photos taken sideways (EXIF orientation) are stored upright', async () => {
  // ภาพจริง 200x100 แต่ EXIF บอกให้หมุน 90° (orientation 6) จึงต้องแสดงเป็น 100x200
  const sideways = await sharp({ create: { width: 200, height: 100, channels: 3, background: '#000' } })
    .jpeg().withMetadata({ orientation: 6 }).toBuffer();
  const url = await savePhoto({ mimetype: 'image/jpeg', buffer: sideways, originalname: 'phone.jpg' });
  created.push(idOf(url));
  const { rows: [p] } = await pool.query('SELECT data FROM photos WHERE photo_id=$1', [idOf(url)]);
  const meta = await sharp(p.data).metadata();
  assert.deepEqual([meta.width, meta.height, meta.orientation ?? 1], [100, 200, 1]);
});

test('small photos are not enlarged', async () => {
  const url = await savePhoto({ mimetype: 'image/png', buffer: PNG, originalname: 'a.png' });
  created.push(idOf(url));
  const { rows: [p] } = await pool.query('SELECT data FROM photos WHERE photo_id=$1', [idOf(url)]);
  assert.equal((await sharp(p.data).metadata()).width, 1);
});

test('a broken file that claims to be an image is rejected with 400', async () => {
  await assert.rejects(savePhoto({ mimetype: 'image/jpeg', buffer: Buffer.from('not really a jpeg'), originalname: 'x.jpg' }), (e) => e.status === 400);
});

test('savePhoto returns null when no file was sent', async () => {
  assert.equal(await savePhoto(undefined), null);
});

test('savePhoto rejects files that are not images with 400', async () => {
  await assert.rejects(savePhoto({ mimetype: 'application/pdf', buffer: Buffer.from('%PDF'), originalname: 'x.pdf' }), (e) => e.status === 400);
});

test('unknown photo id gives 404', async () => {
  const r = await request(app).get('/api/photos/00000000-0000-4000-8000-000000000000');
  assert.equal(r.status, 404);
});

test('uploading Before/After on a history row stores both in the DB and replacing deletes the old photo', async () => {
  const { rows: [h] } = await pool.query(`INSERT INTO service_history (formula_notes) VALUES ('photo test') RETURNING history_id`);
  const token = `Bearer ${signAccessToken({ kind: 'staff', sub: 1, role: 'staff', name: 'test' })}`;
  try {
    const put = (field) => request(app).put(`/api/customers/history/${h.history_id}`).set('Authorization', token)
      .attach(field, PNG, { filename: `${field}.png`, contentType: 'image/png' });

    const r1 = await put('before');
    assert.equal(r1.status, 200, JSON.stringify(r1.body));
    const r2 = await put('after');
    assert.equal(r2.status, 200, JSON.stringify(r2.body));
    const first = r2.body;
    assert.match(first.before_photo_url, /^\/api\/photos\//);
    assert.match(first.after_photo_url, /^\/api\/photos\//);

    const r3 = await put('before');
    assert.equal(r3.status, 200, JSON.stringify(r3.body));
    assert.notEqual(r3.body.before_photo_url, first.before_photo_url);
    assert.equal(r3.body.after_photo_url, first.after_photo_url);
    assert.equal((await request(app).get(first.before_photo_url)).status, 404, 'old Before photo should be deleted');
    assert.equal((await request(app).get(r3.body.before_photo_url)).status, 200);
    created.push(idOf(r3.body.before_photo_url), idOf(r3.body.after_photo_url));
  } finally {
    await pool.query('DELETE FROM service_history WHERE history_id=$1', [h.history_id]);
  }
});

test('malformed photo id gives 404, not 500', async () => {
  const r = await request(app).get('/api/photos/not-a-uuid');
  assert.equal(r.status, 404);
});
