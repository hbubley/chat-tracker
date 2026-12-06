import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The UI lives in client/. In dev, Vite serves it on :5173 and proxies /api to the Node server on :8765.
// `npm run build` outputs client/dist, which server.js serves in production.
export default defineConfig({
  root: 'client',
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:8765' } },
  build: { outDir: 'dist', emptyOutDir: true },
});
