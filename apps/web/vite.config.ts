import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@shared': fileURLToPath(new URL('../../shared', import.meta.url)),
      '@assets': fileURLToPath(new URL('../../assets', import.meta.url)),
    },
  },
  server: { host: true, port: 5310, fs: { allow: ['../..'] } },
  build: { target: 'es2020', chunkSizeWarningLimit: 2000 },
});
