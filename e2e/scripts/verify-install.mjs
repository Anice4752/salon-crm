// Step-5 check: 4 seed logins + customer login + public catalog, using the real app in-process (no network, no live domains).
// Usage: node scripts/verify-install.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../lib/db.mjs'; // loads server/.env

process.env.LINE_CHANNEL_ACCESS_TOKEN = '';
process.env.CLOUDINARY_URL = '';
process.env.NODE_ENV = 'test'; // disables rate limit
const here = path.dirname(fileURLToPath(import.meta.url));
const server = path.resolve(here, '../../server');
const request = createRequire(path.join(server, 'package.json'))('supertest');
const { createApp } = await import(pathToFileURL(path.join(server, 'src/app.js')).href);
const { pool } = await import(pathToFileURL(path.join(server, 'src/db/pool.js')).href);
const app = createApp();
let bad = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); if (!ok) bad++; };
for (const [u, p] of [['admin', 'admin1234'], ['manager', 'manager1234'], ['nan', 'staff1234'], ['boss', 'staff1234']]) {
  const r = await request(app).post('/api/auth/staff/login').send({ username: u, password: p });
  check(`staff login ${u}`, r.status === 200 && !!r.body.accessToken, `status=${r.status}`);
}
const c = await request(app).post('/api/auth/customer/login').send({ phone: '0812345678', password: 'customer1234' });
check('customer login 0812345678', c.status === 200, `status=${c.status}`);
const l = await request(app).post('/api/auth/staff/login').send({ username: 'left1', password: 'staff1234' });
check('resigned left1 is refused', l.status === 401, `status=${l.status}`);
const cat = await request(app).get('/api/public/catalog');
const n = Array.isArray(cat.body.services) ? cat.body.services.length : (Array.isArray(cat.body) ? cat.body.length : -1);
check('public catalog has services', cat.status === 200 && n > 0, `status=${cat.status} services=${n}`);
await pool.end();
process.exit(bad ? 1 : 0);
