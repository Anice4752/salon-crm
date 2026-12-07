// เก็บรูป Before/After ในฐานข้อมูล (ตาราง photos) แทนดิสก์ของเซิร์ฟเวอร์
// ดิสก์ของ Render ถูกล้างทุกครั้งที่ deploy และเครื่อง dev กับ Render ใช้ฐานข้อมูลเดียวกัน
import sharp from 'sharp';
import { pool } from '../db/pool.js';
import { badRequest } from './errors.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const URL_PREFIX = '/api/photos/';

const MAX_WIDTH = 1280;

/** หมุนตาม EXIF แล้วย่อเป็น WebP กว้างไม่เกิน 1280px (รูปละ ~100–200KB แทนหลาย MB) */
async function shrink(buffer) {
  try {
    return await sharp(buffer).rotate().resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  } catch {
    throw badRequest('ไฟล์รูปภาพเสียหรือไม่รองรับ');
  }
}

/** บันทึกรูปแล้วคืนลิงก์ /api/photos/:id (คืน null ถ้าไม่ได้ส่งไฟล์มา) */
export async function savePhoto(file, db = pool) {
  if (!file) return null;
  if (!/^image\//.test(file.mimetype)) throw badRequest('ไฟล์ต้องเป็นรูปภาพ');
  const data = await shrink(file.buffer);
  const { rows: [p] } = await db.query(
    'INSERT INTO photos (content_type, data, byte_size) VALUES ($1, $2, $3) RETURNING photo_id',
    ['image/webp', data, data.length]);
  return `${URL_PREFIX}${p.photo_id}`;
}

/** อ่านรูปจากฐานข้อมูล (คืน null ถ้าไม่พบหรือรหัสผิดรูปแบบ) */
export async function loadPhoto(id, db = pool) {
  if (!UUID.test(id)) return null;
  const { rows: [p] } = await db.query('SELECT content_type, data FROM photos WHERE photo_id=$1', [id]);
  return p || null;
}

/** ลบรูปตามลิงก์ (ข้ามลิงก์ที่ไม่ใช่รูปในฐานข้อมูล) */
export async function deletePhotos(urls, db = pool) {
  const ids = urls
    .filter((u) => typeof u === 'string' && u.startsWith(URL_PREFIX))
    .map((u) => u.slice(URL_PREFIX.length))
    .filter((id) => UUID.test(id));
  if (ids.length) await db.query('DELETE FROM photos WHERE photo_id = ANY($1::uuid[])', [ids]);
}
