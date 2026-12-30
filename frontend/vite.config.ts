import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The API is always reached through this address, so its cookies belong to one site.
const proxy = { '/api': process.env.API_URL ?? 'http://localhost:8080' };

// Previews send the same security headers as the real site, so the checks notice when a header blocks something.
const site = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).services.frontend;
const headers = Object.fromEntries(site.headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]));

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy, headers },
  define: { __RELEASE__: JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA ?? 'local') },
  build: { target: 'es2022' },
  test: {
    environment: 'happy-dom',
    setupFiles: './src/test/setup.ts',
  },
});
