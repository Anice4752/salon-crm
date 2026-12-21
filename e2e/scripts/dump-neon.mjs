// Dump every table in schema `public` plus the schema definition to the backup folder.
// Usage: node scripts/dump-neon.mjs <label>
import fs from 'node:fs';
import path from 'node:path';
import { query, close } from '../lib/db.mjs';

const label = process.argv[2];
if (!label || !/^[A-Za-z0-9._-]+$/.test(label)) {
  console.error('usage: node scripts/dump-neon.mjs <label>');
  process.exit(1);
}

const OUT_DIR = 'C:\\D_Drive\\salon-crm-backups';
const dataFile = path.join(OUT_DIR, `neon-data-${label}.json`);
const schemaFile = path.join(OUT_DIR, `neon-schema-${label}.json`);

try {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const tablesRes = await query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
     ORDER BY table_name`
  );
  const data = {};
  const counts = {};
  for (const { table_name } of tablesRes.rows) {
    const ident = '"' + table_name.replace(/"/g, '""') + '"';
    const r = await query(`SELECT * FROM public.${ident}`);
    data[table_name] = r.rows;
    counts[table_name] = r.rows.length;
  }
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));

  const columns = await query(
    `SELECT table_name, column_name, data_type, udt_name, is_nullable, column_default,
            character_maximum_length, ordinal_position
     FROM information_schema.columns
     WHERE table_schema = 'public'
     ORDER BY table_name, ordinal_position`
  );
  const constraints = await query(
    `SELECT conrelid::regclass::text AS table_name, conname, contype,
            pg_get_constraintdef(oid) AS definition
     FROM pg_constraint
     WHERE connamespace = 'public'::regnamespace
     ORDER BY table_name, conname`
  );
  const indexes = await query(
    `SELECT tablename AS table_name, indexname, indexdef
     FROM pg_indexes
     WHERE schemaname = 'public'
     ORDER BY tablename, indexname`
  );
  fs.writeFileSync(
    schemaFile,
    JSON.stringify(
      { columns: columns.rows, constraints: constraints.rows, indexes: indexes.rows },
      null,
      2
    )
  );

  console.log(`wrote ${dataFile}`);
  console.log(`wrote ${schemaFile}`);
  console.log('row counts:');
  for (const [t, n] of Object.entries(counts)) console.log(`  ${t}: ${n}`);
} finally {
  await close();
}
