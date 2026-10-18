// Rebuild the self-contained listening page: page.html with sleep-engine.js inlined at the /*__ENGINE__*/ marker.
// Usage (from this folder): node build-page.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const page = readFileSync(new URL('./page.html', import.meta.url), 'utf8');
const engine = readFileSync(new URL('./sleep-engine.js', import.meta.url), 'utf8');
if (!page.includes('/*__ENGINE__*/')) throw new Error('marker /*__ENGINE__*/ not found in page.html');
writeFileSync(new URL('./sleep-ab.html', import.meta.url), page.replace('/*__ENGINE__*/', () => engine));
console.log('sleep-ab.html written');
