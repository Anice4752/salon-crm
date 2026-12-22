// Replace ALL data in the target DB with a copy of a seeded LOCAL database, in ONE transaction (all or nothing).
// Much faster than running db:demo over the network. Dump the target first (npm run dump -- <label>).
// Usage: SEED_URL=postgres://postgres:postgres@localhost:5433/e2e_seed node scripts/copy-seed-to-neon.mjs --yes-wipe-target
import fs from 'node:fs';
import { createRequire } from 'node:module';
const req = createRequire(new URL('../../server/package.json', import.meta.url));
req('dotenv').config({ path: new URL('../../server/.env', import.meta.url), quiet: true });
const pg = req('pg');
const seedUrl = process.env.SEED_URL || '';
if (!/@localhost[:/]/.test(seedUrl)) throw new Error('SEED_URL must be a local database');
if (!process.argv.includes('--yes-wipe-target')) throw new Error('add --yes-wipe-target to confirm');
const src = new pg.Client(seedUrl), dst = new pg.Client(process.env.DATABASE_URL);
await src.connect(); await dst.connect();
const SKIP = new Set(['refresh_tokens']); // logins are not data
const COLS = `SELECT table_name AS t, column_name AS c, data_type AS d FROM information_schema.columns WHERE table_schema='public'
  AND table_name IN (SELECT tablename FROM pg_tables WHERE schemaname='public') ORDER BY 1, 2`;
const [a, b] = [(await src.query(COLS)).rows, (await dst.query(COLS)).rows];
if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('the two databases do not have the same columns');
const tables = [...new Set(a.map((r) => r.t))];
const fks = (await src.query(`SELECT conrelid::regclass::text AS t, confrelid::regclass::text AS ref, a.attname AS col, a.attnotnull AS nn
  FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1] WHERE contype='f' AND connamespace='public'::regnamespace`)).rows.filter((f) => f.t !== f.ref);
// insert parents first; a circular link is filled in afterwards
const order = [], later = [];
const needs = (from, to, seen = new Set()) => from === to || fks.some((f) => f.t === from && !later.includes(f) && !seen.has(f.ref) && needs(f.ref, to, seen.add(f.ref)));
while (order.length < tables.length) {
  const left = tables.filter((t) => !order.includes(t));
  const waits = (t) => fks.filter((f) => f.t === t && !order.includes(f.ref) && !later.includes(f));
  const ready = left.filter((t) => !waits(t).length);
  if (ready.length) order.push(...ready);
  else { const f = left.flatMap(waits).find((x) => !x.nn && needs(x.ref, x.t)); if (!f) throw new Error('unbreakable circular link'); later.push(f); }
}
const pk = async (t) => (await src.query(`SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey) WHERE i.indrelid=$1::regclass AND i.indisprimary`, [t])).rows[0].attname;
try {
  await dst.query('BEGIN');
  // rebuild the tables exactly like db:demo does (schema.sql), then drop the few starter rows it adds
  await dst.query(fs.readFileSync(new URL('../../server/src/db/schema.sql', import.meta.url), 'utf8'));
  for (const t of [...order].reverse()) if ((await dst.query(`SELECT 1 FROM "${t}" LIMIT 1`)).rowCount) await dst.query(`DELETE FROM "${t}"`);
  if (JSON.stringify((await dst.query(COLS)).rows) !== JSON.stringify(a)) throw new Error('schema.sql and the seed do not have the same columns');
  for (const t of order) {
    if (SKIP.has(t)) continue;
    const nulls = later.filter((f) => f.t === t).map((f) => f.col);
    const rows = (await src.query(`SELECT to_jsonb(x)::text AS j, (to_jsonb(x) - $1::text[])::text AS k FROM "${t}" x`, [nulls])).rows;
    let part = [], size = 0;
    const flush = async () => { if (part.length) await dst.query(`INSERT INTO "${t}" SELECT * FROM jsonb_populate_recordset(NULL::"${t}", $1::jsonb)`, [`[${part.join(',')}]`]); part = []; size = 0; };
    for (const r of rows) { part.push(r.k); size += r.k.length; if (size > 2e6) await flush(); }
    await flush();
  }
  for (const f of later) {
    const id = await pk(f.t);
    const rows = (await src.query(`SELECT json_agg(json_build_object('id', "${id}", 'v', "${f.col}"))::text AS j FROM "${f.t}" WHERE "${f.col}" IS NOT NULL`)).rows[0].j;
    if (rows) await dst.query(`UPDATE "${f.t}" x SET "${f.col}"=j.v FROM json_to_recordset($1::json) AS j(id int, v int) WHERE x."${id}"=j.id`, [rows]);
  }
  const seqs = (await dst.query(`SELECT c.table_name AS t, c.column_name AS c, pg_get_serial_sequence('"'||c.table_name||'"', c.column_name) AS s FROM information_schema.columns c WHERE table_schema='public' AND column_default LIKE 'nextval%'`)).rows;
  for (const s of seqs) if (s.s) await dst.query(`SELECT setval($1, COALESCE((SELECT MAX("${s.c}") FROM "${s.t}"), 0) + 1, false)`, [s.s]);
  // same content? compare a fingerprint of every table before committing
  for (const t of tables) {
    if (SKIP.has(t)) continue;
    const q = `SELECT count(*)::int AS n, md5(COALESCE(string_agg(h, '' ORDER BY h COLLATE "C"), '')) AS m FROM (SELECT md5(to_jsonb(x)::text) AS h FROM "${t}" x) y`;
    const [x, y] = [(await src.query(q)).rows[0], (await dst.query(q)).rows[0]];
    if (x.n !== y.n || x.m !== y.m) throw new Error(`${t}: copy differs (${x.n} vs ${y.n} rows)`);
    console.log(`  ${t}: ${y.n}`);
  }
  await dst.query('COMMIT'); console.log('committed');
} catch (e) { await dst.query('ROLLBACK').catch(() => {}); console.error('ROLLED BACK:', e.message); process.exitCode = 1; }
await src.end(); await dst.end();
