// Renames the single-file build output and enforces the size budget (< 10 MB).
import { renameSync, statSync, readFileSync } from 'node:fs';

const target = 'dist-single/survey-bi-poc.html';
renameSync('dist-single/index.html', target);
const size = statSync(target).size;
const html = readFileSync(target, 'utf8');
if (/<script[^>]+src=|<link[^>]+rel="stylesheet"[^>]+href=|url\((?!data:|#|%23|["']?data:)/.test(html)) {
  throw new Error('single-file build still references external assets');
}
if (size >= 10 * 1024 * 1024) throw new Error(`survey-bi-poc.html too large: ${size} bytes`);
console.log(`${target}: ${(size / 1024 / 1024).toFixed(2)} MB`);
