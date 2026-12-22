import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  cacheDir: process.env.DEV_CACHE_DIR || undefined,
  server: {
    // dev: ส่ง /api ไป Backend (รวมรูปที่ /api/photos)
    proxy: { '/api': `http://localhost:${process.env.DEV_API_PORT || 4000}` },
  },
});
