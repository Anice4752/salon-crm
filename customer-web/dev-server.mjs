// เปิดเว็บลูกค้าในเครื่อง: npm run dev:customer → http://localhost:5174 (ไม่ใช้ dependency เพิ่ม; ไม่ขึ้น Vercel)
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.CUSTOMER_WEB_PORT || 5174);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8',
};
const HIDDEN = new Set(['dev-server.mjs', '_original-docs', 'README.md', '.vercelignore']);

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const rel = decodeURIComponent(url.pathname) === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const file = path.resolve(ROOT, rel);
    // กัน ../ ออกนอกโฟลเดอร์ และไม่เสิร์ฟไฟล์ที่ไม่ใช่ของเว็บ
    if (!file.startsWith(ROOT + path.sep) || HIDDEN.has(path.relative(ROOT, file).split(path.sep)[0])) throw Object.assign(new Error('forbidden'), { code: 'ENOENT' });
    let data = await fs.readFile(file);
    // ชุดเทสรันหลายชุดพร้อมกัน: ชี้ config.js ไปพอร์ต API ของชุดนั้น
    if (rel === 'config.js' && process.env.DEV_API_PORT) data = data.toString('utf8').replace(':4000`', `:${process.env.DEV_API_PORT}\``);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('ไม่พบหน้านี้');
  }
}).listen(PORT, () => console.log(`customer-web: http://localhost:${PORT}`));
