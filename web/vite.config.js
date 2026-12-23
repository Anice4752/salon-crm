import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

const proxy = { '/api': `http://localhost:${process.env.DEV_API_PORT || 4000}` };

export default defineConfig({
  // DEV_HTTPS=1 (ชุดทดลอง npm run trial): มือถือเปิดกล้องได้เฉพาะหน้า https
  plugins: [react(), tailwindcss(), ...(process.env.DEV_HTTPS ? [basicSsl()] : [])],
  cacheDir: process.env.DEV_CACHE_DIR || undefined,
  server: {
    // dev: ส่ง /api ไป Backend (รวมรูปที่ /api/photos)
    proxy,
  },
  preview: { proxy },
});
