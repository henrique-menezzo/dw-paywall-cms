import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// two pages from the same code: / is V1 (edit and publish), /v2/ adds the A/B tests
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/dw-paywall-cms/' : '/',
  plugins: [react()],
  server: { host: true },
  build: { rollupOptions: { input: ['index.html', 'v2/index.html'] } },
}));
