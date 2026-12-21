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

// Tag-balance check: every opened non-void element must be closed in order (catches an unclosed <ul>/<div>).
{
  const VOID = new Set(['meta', 'link', 'br', 'hr', 'img', 'input', 'line', 'path', 'rect', 'circle']);
  const body = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(style|script)[\s\S]*?<\/\1>/g, '');
  const stack = [];
  for (const m of body.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g)) {
    const [, close, tag, self] = m;
    const t = tag.toLowerCase();
    if (VOID.has(t) || self) continue;
    if (!close) { stack.push(t); continue; }
    const top = stack.pop();
    if (top !== t) { console.log(`tag mismatch: </${t}> closes <${top}> near "${m[0]}"`); process.exitCode = 1; break; }
  }
  if (stack.length && process.exitCode !== 1) { console.log(`unclosed: ${stack.join(',')}`); process.exitCode = 1; }
}
