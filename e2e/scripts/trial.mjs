// ชุดทดลองสแกนรับของ: เปิดครั้งเดียวได้ทั้งฐานข้อมูลในเครื่อง + API + เว็บพนักงานแบบ https ให้มือถือใน Wi-Fi เดียวกันเข้าได้
//   npm run trial            เปิดต่อจากที่ลองค้างไว้
//   npm run trial -- --fresh ล้างข้อมูลทดลองแล้วเริ่มใหม่
//   TRIAL_DB=ชื่อฐาน npm run trial  ใช้ฐานในเครื่องตัวอื่นที่มีอยู่แล้ว (เช่น สำเนาข้อมูล Neon)
// ใช้ฐานข้อมูล salon_trial ในเครื่องนี้เท่านั้น ไม่แตะ Neon และไม่ส่ง LINE · กด Ctrl+C เพื่อปิด
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { checkDigit, ean13Bits } from '../../web/src/lib/barcode.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const pg = createRequire(path.join(root, 'server/package.json'))('pg');
const QRCode = createRequire(path.join(root, 'web/package.json'))('qrcode');
const PG_START = 'C:/D_Drive/salon-crm-testdb/start.mjs';
const BASE = 'postgres://postgres:postgres@localhost:5433';
const PORT = { db: 5433, api: 4900, web: 5900, sheet: 5901, customer: 5902 };
const DB = process.env.TRIAL_DB || 'salon_trial';
if (!/^salon_[a-z0-9_]+$/.test(DB)) { console.error('TRIAL_DB ต้องขึ้นต้นด้วย salon_'); process.exit(1); }
// ที่อยู่ในวง Wi-Fi: ตัด adapter จำลอง (VPN, WSL, Hyper-V, VirtualBox ซึ่งใช้ 192.168.56.x) ออก
const lan = Object.entries(os.networkInterfaces()).filter(([n]) => !/vethernet|wsl|virtualbox|vmware|vpn|tailscale|zerotier|loopback/i.test(n))
  .flatMap(([, a]) => a).filter((a) => a.family === 'IPv4' && !a.internal && !/^(169\.254|192\.168\.56)\./.test(a.address)).map((a) => a.address);
const customerUrl = `http://${lan[0] || 'localhost'}:${PORT.customer}`;
const env = { ...process.env, DATABASE_URL: `${BASE}/${DB}`, LINE_CHANNEL_ACCESS_TOKEN: '', CLOUDINARY_URL: '', PORT: String(PORT.api), DEV_API_PORT: String(PORT.api), DEV_HTTPS: '1', VITE_API_URL: '', VITE_CUSTOMER_WEB_URL: customerUrl, CUSTOMER_WEB_PORT: String(PORT.customer), CORS_ORIGINS: '*' };

const kids = [];
const stop = (code = 0) => { for (const k of kids) k.kill(); process.exit(code); };
process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop());
const isOpen = (port) => new Promise((ok) => { const s = net.connect(port, '127.0.0.1'); s.on('connect', () => { s.destroy(); ok(true); }); s.on('error', () => ok(false)); });
async function waitFor(port, what) { for (let i = 0; i < 120; i++) { if (await isOpen(port)) return; await new Promise((r) => setTimeout(r, 500)); } console.error(`${what} เปิดไม่ขึ้น`); stop(1); }
function start(args, cwd) { const k = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'ignore', 'inherit'] }); kids.push(k); return k; }
const must = (args, cwd) => { const r = spawnSync(process.execPath, args, { cwd, env, stdio: ['ignore', 'ignore', 'inherit'] }); if (r.status) stop(1); };

for (const p of [PORT.api, PORT.web, PORT.sheet, PORT.customer]) if (await isOpen(p)) { console.error(`ช่อง ${p} ถูกใช้อยู่ ชุดทดลองอาจเปิดค้างอยู่แล้วในหน้าต่างอื่น`); process.exit(1); }
if (!(await isOpen(PORT.db))) { console.log('กำลังเปิดฐานข้อมูลในเครื่อง…'); start([PG_START], root); await waitFor(PORT.db, 'ฐานข้อมูล'); await new Promise((r) => setTimeout(r, 1500)); }

const admin = new pg.Client({ connectionString: `${BASE}/postgres` });
await admin.connect();
const exists = (await admin.query(`SELECT 1 FROM pg_database WHERE datname=$1`, [DB])).rowCount > 0;
if (!exists || process.argv.includes('--fresh')) {
  console.log('กำลังสร้างข้อมูลทดลอง (ประมาณ 1 นาที)…');
  await admin.query(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${DB} TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'`);
  must(['src/db/demo.js'], path.join(root, 'server'));
}
await admin.end();

const db = new pg.Client({ connectionString: env.DATABASE_URL });
await db.connect();
for (const f of ['2026-12-31-fix-all.sql', '2026-12-31-user-mistakes.sql']) await db.query(fs.readFileSync(path.join(root, 'server/src/db/migrations', f), 'utf8')); // ฐานทดลองที่สร้างก่อนรอบนี้ยังไม่มีคอลัมน์ใหม่ (เพิ่มอย่างเดียว รันซ้ำได้)
const withCheck = (d) => d + checkDigit(d);
const { rows: products } = await db.query('SELECT product_id, product_name FROM products ORDER BY product_id');
if (!(await db.query(`SELECT 1 FROM purchase_orders WHERE po_number LIKE 'PO-TRIAL-%'`)).rowCount) {
  // ข้อมูลจำลองไม่มีเลขที่ถูกหลัก EAN: ใส่ให้ใหม่ และเว้น 4 ตัวท้ายไว้ลองผูกกับของจริง / ลอง QR ของร้าน
  await db.query('UPDATE products SET barcode=NULL'); // สำเนาข้อมูลจริงอาจมีเลขซ้ำกับที่กำลังจะใส่
  for (const [i, p] of products.entries()) await db.query('UPDATE products SET barcode=$2 WHERE product_id=$1', [p.product_id, i < products.length - 4 ? withCheck(`8850000${String(p.product_id).padStart(5, '0')}`) : null]);
  const sup = (await db.query('SELECT supplier_id FROM suppliers ORDER BY 1')).rows;
  const make = async (no, supplier, lines) => {
    const { rows: [po] } = await db.query(`INSERT INTO purchase_orders (po_number, supplier_id, total_cost, created_by) VALUES ($1,$2,0,(SELECT MIN(staff_id) FROM staff)) RETURNING po_id`, [`PO-TRIAL-${no}`, supplier?.supplier_id]);
    for (const [p, n] of lines) await db.query(`INSERT INTO purchase_order_details (po_id, product_id, unit_type, quantity_ordered, unit_cost, subtotal) VALUES ($1,$2,'PACK',$3,0,0)`, [po.po_id, p.product_id, n]);
  };
  await make(1, sup[0], [[products[0], 3], [products[1], 2], [products[2], 1]]);
  await make(2, sup[1], [[products[3], 2], [products.at(-1), 1]]);
}
const { rows: sample } = await db.query('SELECT product_name, barcode FROM products WHERE barcode IS NOT NULL ORDER BY product_id LIMIT 8');
await db.end();

console.log('กำลังเปิดเว็บ…');
const vite = path.join(root, 'web/node_modules/vite/bin/vite.js');
const out = path.join(root, 'web/node_modules/.trial');
must([vite, 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], path.join(root, 'web'));
start(['src/index.js'], path.join(root, 'server'));
start(['customer-web/dev-server.mjs'], root);
start([vite, 'preview', '--outDir', out, '--host', '--port', String(PORT.web), '--strictPort'], path.join(root, 'web'));

/** แท่งบาร์โค้ด EAN-13 เป็น SVG */
function ean13(code) {
  const bits = ean13Bits(code);
  return `<svg viewBox="-10 0 115 46" width="230" height="92"><rect x="-10" width="115" height="46" fill="#fff"/>${[...bits].map((b, i) => (b === '1' ? `<rect x="${i}" y="4" width="1.02" height="38"/>` : '')).join('')}</svg>`;
}
const urls = (lan.length ? lan : ['localhost']).map((ip) => `https://${ip}:${PORT.web}/receive`);
const qr = (u) => QRCode.toDataURL(u, { width: 220, margin: 3 });
const qrs = await Promise.all(urls.map(qr));
const staffUrl = urls[0].replace('/receive', '/tables');
const [staffQr, customerQr] = await Promise.all([qr(staffUrl), qr(customerUrl)]);
const page = `<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ชุดทดลอง MY88 SALON</title>
<style>body{font:16px/1.6 "Noto Sans Thai",Tahoma,sans-serif;max-width:900px;margin:2rem auto;padding:0 1rem;color:#191919}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:48px 24px}.c{border:1px solid #e2deda;border-radius:12px;padding:12px;text-align:center}code{background:#f5ede4;padding:0 .3em}</style>
<h1>ชุดทดลอง MY88 SALON</h1>
<p>ข้อมูลอยู่ในคอมเครื่องนี้เท่านั้น ไม่แตะข้อมูลบนเว็บจริงและไม่ส่ง LINE</p>
<h2>เปิดทั้งระบบ</h2><div class="g"><div class="c"><b>เว็บพนักงาน</b><br><img src="${staffQr}" width="220" height="220" alt=""><br><a href="${staffUrl}">${staffUrl}</a></div><div class="c"><b>เว็บลูกค้า</b><br><img src="${customerQr}" width="220" height="220" alt=""><br><a href="${customerUrl}">${customerUrl}</a></div></div>
<h1>สแกนรับของ</h1>
<h2>1. เปิดเว็บบนมือถือ (ต้องต่อ Wi-Fi เดียวกับคอมเครื่องนี้)</h2>
${urls.map((u, i) => `<p><img src="${qrs[i]}" width="220" height="220" alt=""><br><code>${u}</code></p>`).join('')}
<p>มือถือจะเตือนว่าไม่ปลอดภัย เพราะเป็นเว็บทดลองในเครื่องนี้ กด <b>ขั้นสูง</b> แล้ว <b>ไปต่อ</b> (iPhone: แสดงรายละเอียด แล้ว เยี่ยมชมเว็บไซต์นี้)<br>
เข้าสู่ระบบ: พนักงาน <code>nan</code> / <code>staff1234</code> · ผู้ดูแลระบบ <code>admin</code> / <code>admin1234</code></p>
<h2>2. สแกนบาร์โค้ดตัวอย่างจากจอนี้</h2>
<div class="g">${sample.map((p) => `<div class="c">${ean13(p.barcode)}<div>${p.barcode}</div><b>${p.product_name.replace(/[<&]/g, '')}</b></div>`).join('')}</div>
<h2>3. ลองกับของจริง</h2><p>สแกนขวดหรือกล่องในร้าน ระบบจะถามว่าเป็นสินค้าตัวไหน เลือกครั้งเดียวแล้วจำได้<br>สินค้าตัวอย่างที่มีบาร์โค้ดอยู่แล้วต้องเข้าด้วย <code>admin</code> จึงเปลี่ยนเลขได้</p></html>`;
http.createServer((_q, r) => r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page)).listen(PORT.sheet, '127.0.0.1');
await waitFor(PORT.api, 'API'); await waitFor(PORT.web, 'เว็บ'); await waitFor(PORT.customer, 'เว็บลูกค้า');
console.log(`READY\nเปิดบนคอม: http://localhost:${PORT.sheet}   (มี QR ให้มือถือสแกนเข้าเว็บ และบาร์โค้ดตัวอย่าง)\nเว็บพนักงาน: ${staffUrl}\nเว็บลูกค้า: ${customerUrl}\nรับของ (มือถือ): ${urls.join('  ')}`);
