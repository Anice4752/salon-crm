// Coverage check for docs/system-map.html: prints every route path of web/src/App.jsx and every file of
// server/src/modules/ that the map never mentions. Printing nothing = full coverage.
// A route counts as covered only when written as <code>/path</code> in the map (so "/" does not match by accident).
// Run: node e2e/scripts/check-system-map.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const html = fs.readFileSync(path.join(root, 'docs/system-map.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'web/src/App.jsx'), 'utf8');
const missing = [];

for (const m of app.matchAll(/<Route\s[^>]*path="([^"]+)"/g)) {
  if (!html.includes(`<code>${m[1]}</code>`)) missing.push(`route ${m[1]}`);
}
for (const f of fs.readdirSync(path.join(root, 'server/src/modules'))) {
  if (!html.includes(f)) missing.push(`module ${f}`);
}
for (const m of missing) console.log(m);
process.exitCode = missing.length ? 1 : 0;
