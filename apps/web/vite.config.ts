/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

const here = path.dirname(fileURLToPath(import.meta.url));

// Replaces the favicon link with a data URI so the single file has no external references.
const inlineFavicon: Plugin = {
  name: 'inline-favicon',
  transformIndexHtml(html) {
    const svg = readFileSync(path.resolve(here, 'public/favicon.svg'), 'utf8');
    const uri = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    return html.replace('href="./favicon.svg"', `href="${uri}"`);
  },
};

// The demo data package is bundled as a module (no fetch), so the build also works via file://.
// DEMO_DATA_PATH lets the pipeline export (#18) replace the example data without code changes.
const demoDataPath = process.env.DEMO_DATA_PATH
  ? path.resolve(process.env.DEMO_DATA_PATH)
  : path.resolve(here, '../../contracts/demo-data/example/demo-data.json');

// `vite build --mode singlefile` inlines JS, CSS, fonts and data into one HTML file
// (survey-bi-poc.html) that opens via double click without network access.
export default defineConfig(({ mode }) => {
  const single = mode === 'singlefile';
  return {
    base: './',
    plugins: single
      ? [react(), inlineFavicon, viteSingleFile({ removeViteModuleLoader: true })]
      : [react()],
    resolve: {
      alias: { '@demo-data': demoDataPath },
    },
    build: {
      target: 'es2022',
      assetsInlineLimit: single ? 100_000_000 : 0,
      outDir: single ? 'dist-single' : 'dist',
      copyPublicDir: !single,
      // The embedded demo data package makes the main chunk large on purpose.
      chunkSizeWarningLimit: 1200,
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
    },
  };
});
