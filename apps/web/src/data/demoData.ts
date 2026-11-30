// The package is imported as a module and bundled, so the app needs no fetch and also works
// when opened via file:// or as a single HTML file (#20). See vite.config.ts (@demo-data).
import raw from '@demo-data';
import { parseDemoData } from './load';

export const demoData = parseDemoData(raw);
