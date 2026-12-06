import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config.js';

// ถ้าตั้ง CLOUDINARY_URL จะอัปโหลดขึ้น Cloudinary (ตาม TechStack ข้อ 7)
// ถ้าไม่ได้ตั้ง จะเก็บในเครื่อง (แผนสำรอง Multer สำหรับรันบนเครื่อง/วันนำเสนอ)
const useCloudinary = Boolean(config.cloudinaryUrl);
if (useCloudinary) cloudinary.config({ secure: true });

export async function saveImage(file) {
  if (!file) return null;
  if (!/^image\//.test(file.mimetype)) throw Object.assign(new Error('ไฟล์ต้องเป็นรูปภาพ'), { status: 400 });
  if (useCloudinary) {
    const res = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        { folder: 'salon-crm/history', type: 'authenticated', transformation: [{ width: 1280, crop: 'limit', quality: 'auto' }] },
        (err, out) => (err ? reject(err) : resolve(out)),
      ).end(file.buffer);
    });
    return res.secure_url;
  }
  const ext = (file.originalname.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const name = `${crypto.randomUUID()}.${ext}`;
  await fs.mkdir(config.uploadDir, { recursive: true });
  await fs.writeFile(path.join(config.uploadDir, name), file.buffer);
  return `/uploads/${name}`;
}
