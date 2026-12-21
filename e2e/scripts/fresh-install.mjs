// Fresh install check: schema.sql -> migrations (twice) -> seed() -> schema snapshot -> diff vs pre-wipe snapshot.
// WIPES the Neon database (authorized 2026-12-22). Usage: node scripts/fresh-install.mjs [beforeLabel] [afterLabel]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { query, close } from '../lib/db.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.resolve(here, '../../server/src/db');
const BACKUPS = 'C:\\D_Drive\\salon-crm-backups';
const beforeLabel = process.argv[2] || 'before-final-recheck-2026-12-22';
const afterLabel = process.argv[3] || 'fresh-install-2026-12-22';
const issues = [];
const note = (s) => { issues.push(s); console.log('  !! ' + s); };

async function snapshot() {
  const columns = (await query(
    `SELECT table_name, column_name, data_type, udt_name, is_nullable, column_default,
            character_maximum_length, ordinal_position
     FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name, ordinal_position`)).rows;
  const constraints = (await query(
    `SELECT conrelid::regclass::text AS table_name, conname, contype, pg_get_constraintdef(oid) AS definition
     FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY table_name, conname`)).rows;
  const indexes = (await query(
    `SELECT tablename AS table_name, indexname, indexdef FROM pg_indexes
     WHERE schemaname='public' ORDER BY tablename, indexname`)).rows;
  const enums = (await query(
    `SELECT t.typname, e.enumlabel, e.enumsortorder FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid
     JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' ORDER BY t.typname, e.enumsortorder`)).rows;
  return { columns, constraints, indexes, enums };
}

// 1. schema.sql
console.log('1. schema.sql');
await query(fs.readFileSync(path.join(dbDir, 'schema.sql'), 'utf8'));

// 2/3. migrations, twice
const migDir = path.join(dbDir, 'migrations');
const files = fs.readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
for (const pass of [1, 2]) {
  console.log(`${pass + 1}. migrations pass ${pass}`);
  for (const f of files) {
    try { await query(fs.readFileSync(path.join(migDir, f), 'utf8')); console.log(`  ok ${f}`); }
    catch (e) { note(`migration ${f} pass ${pass} FAILED: ${e.message}`); }
  }
}

// 4. seed
console.log('4. seed()');
const { seed } = await import(pathToFileURL(path.join(dbDir, 'seed.js')).href);
const { pool } = await import(pathToFileURL(path.join(dbDir, 'pool.js')).href);
try { await seed(pool); console.log('  seeded'); } catch (e) { note(`seed() FAILED: ${e.message}`); }
await pool.end();
const counts = {};
for (const t of ['staff', 'staff_credentials', 'customers', 'services', 'products', 'salon_tables']) {
  counts[t] = (await query(`SELECT count(*)::int n FROM ${t}`)).rows[0].n;
}
console.log('  counts', JSON.stringify(counts));

// 5. snapshot + diff
console.log('5. snapshot + diff');
const after = await snapshot();
fs.writeFileSync(path.join(BACKUPS, `neon-schema-${afterLabel}.json`), JSON.stringify(after, null, 2));
const before = JSON.parse(fs.readFileSync(path.join(BACKUPS, `neon-schema-${beforeLabel}.json`), 'utf8'));
console.log(`  before enums: ${before.enums ? before.enums.length : 'NOT CAPTURED'}; after enums: ${after.enums.length}`);

const byTable = {};
const add = (t, s) => { (byTable[t] ||= []).push(s); };
function diffSet(kind, keyFn, b, a, cmp) {
  const bm = new Map(b.map((r) => [keyFn(r), r]));
  const am = new Map(a.map((r) => [keyFn(r), r]));
  for (const [k, r] of bm) {
    if (!am.has(k)) add(r.table_name, `${kind} MISSING in fresh: ${k}`);
    else { const d = cmp(r, am.get(k)); if (d) add(r.table_name, `${kind} DIFFERS ${k}: ${d}`); }
  }
  for (const [k, r] of am) if (!bm.has(k)) add(r.table_name, `${kind} EXTRA in fresh: ${k}`);
}
const norm = (s) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim());
diffSet('column', (r) => `${r.table_name}.${r.column_name}`, before.columns, after.columns, (x, y) => {
  const d = [];
  for (const f of ['data_type', 'udt_name', 'is_nullable', 'column_default', 'character_maximum_length'])
    if (norm(x[f]) !== norm(y[f])) d.push(`${f}: ${x[f]} -> ${y[f]}`);
  return d.join('; ');
});
diffSet('constraint', (r) => `${r.table_name}.${r.conname}`, before.constraints, after.constraints,
  (x, y) => (norm(x.definition) !== norm(y.definition) || x.contype !== y.contype ? `${x.definition} -> ${y.definition}` : ''));
diffSet('index', (r) => `${r.table_name}.${r.indexname}`, before.indexes, after.indexes,
  (x, y) => (norm(x.indexdef) !== norm(y.indexdef) ? `${x.indexdef} -> ${y.indexdef}` : ''));
// column order (informational)
const ord = (s) => { const m = {}; for (const c of s.columns) (m[c.table_name] ||= []).push(c.column_name); return m; };
const bo = ord(before), ao = ord(after);
for (const t of Object.keys(bo)) if (ao[t] && JSON.stringify(bo[t].filter((c) => ao[t].includes(c))) !== JSON.stringify(ao[t].filter((c) => bo[t].includes(c))))
  add(t, `column ORDER differs (informational): before=[${bo[t]}] after=[${ao[t]}]`);

const tables = Object.keys(byTable).sort();
if (!tables.length) console.log('  schema identical (columns/constraints/indexes)');
for (const t of tables) { console.log(`  [${t}]`); for (const s of byTable[t]) console.log('    ' + s); }
console.log('enum labels (fresh):', JSON.stringify(after.enums));
console.log(issues.length ? `ISSUES: ${issues.length}` : 'no install issues');
await close();
