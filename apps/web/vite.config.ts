/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = path.dirname(fileURLToPath(import.meta.url));

// The demo data package is bundled as a module (no fetch), so the build also works via file://.
// Order: DEMO_DATA_PATH, the pipeline export (demo-export, #18), the example data.
const exported = path.resolve(here, 'public/data/demo-data.json');
const demoDataPath = process.env.DEMO_DATA_PATH
  ? path.resolve(process.env.DEMO_DATA_PATH)
  : existsSync(exported)
    ? exported
    : path.resolve(here, '../../contracts/demo-data/example/demo-data.json');

export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: { '@demo-data': demoDataPath },
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    // The embedded demo data package makes the main chunk large on purpose.
    chunkSizeWarningLimit: 1200,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
