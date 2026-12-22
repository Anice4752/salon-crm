// Cross-check: every BUG-xx / UX-xx in the bug report has a test tagged @BUG-xx / @UX-xx in e2e/, and every
// tagged test has an entry in the report (and in the ledger e2e/results/bugs.md).
// Usage (from the repo root or e2e/):  node e2e/scripts/check-report-tags.mjs [report.md]
// Prints one line per mismatch and exits 1 if there is any; prints a short summary and exits 0 otherwise.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const E2E = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(E2E, '..');
const REPORT = path.resolve(process.argv[2] || path.join(ROOT, 'docs', 'RECHECK-2026-12.md'));
const LEDGER = path.join(E2E, 'results', 'bugs.md');
const ID = /\b(BUG|UX)-(\d{2,})\b/g;

const idsIn = (text, re = ID) => new Set([...text.matchAll(re)].map((m) => `${m[1]}-${m[2]}`));
const sort = (s) => [...s].sort((a, b) => a.split('-')[0].localeCompare(b.split('-')[0]) || Number(a.split('-')[1]) - Number(b.split('-')[1]));

function specFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.') || e.name === 'test-results' || e.name === 'playwright-report') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...specFiles(p));
    else if (/\.spec\.mjs$/.test(e.name)) out.push(p);
  }
  return out;
}

// tags = "@BUG-07" inside the spec files that the main suite runs (api/ and ui/)
const tagged = new Map();
for (const f of [...specFiles(path.join(E2E, 'api')), ...specFiles(path.join(E2E, 'ui'))]) {
  for (const id of idsIn(fs.readFileSync(f, 'utf8'), /@(BUG|UX)-(\d{2,})\b/g)) {
    if (!tagged.has(id)) tagged.set(id, []);
    tagged.get(id).push(path.relative(E2E, f).replaceAll('\\', '/'));
  }
}
if (!fs.existsSync(REPORT)) { console.log(`report not found: ${REPORT}`); process.exit(1); }
const report = idsIn(fs.readFileSync(REPORT, 'utf8'));
const ledger = fs.existsSync(LEDGER) ? idsIn(fs.readFileSync(LEDGER, 'utf8')) : new Set();

const problems = [];
for (const id of sort(report)) if (!tagged.has(id)) problems.push(`${id}: in the report but no test is tagged @${id}`);
for (const id of sort(tagged.keys())) if (!report.has(id)) problems.push(`@${id}: tagged in ${tagged.get(id).join(', ')} but missing from the report`);
for (const id of sort(tagged.keys())) if (!ledger.has(id)) problems.push(`@${id}: tagged but missing from e2e/results/bugs.md`);
for (const id of sort(ledger)) if (!tagged.has(id)) problems.push(`${id}: in e2e/results/bugs.md but no test is tagged @${id}`);

if (problems.length) {
  for (const p of problems) console.log(p);
  process.exit(1);
}
const n = (pre) => [...report].filter((id) => id.startsWith(pre)).length;
console.log(`ok: ${n('BUG')} BUG + ${n('UX')} UX ids, report = tests = ledger (${path.relative(ROOT, REPORT).replaceAll('\\', '/')})`);
