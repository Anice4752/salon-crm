import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // dev: ส่ง /api ไป Backend (รวมรูปที่ /api/photos)
    proxy: { '/api': 'http://localhost:4000' },
  },
});
