import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: ['.style.dev', '.agent37.app', '.freebuff.site', 'localhost', '127.0.0.1'],
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1600,
  },
});
