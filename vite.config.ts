import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// four pages from the same code, one per phase: / is V1, then /v2/, /v3/ and /v4/
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/dw-paywall-cms/' : '/',
  plugins: [react()],
  server: { host: true },
  build: { rollupOptions: { input: ['index.html', 'v2/index.html', 'v3/index.html', 'v4/index.html'] } },
}));
