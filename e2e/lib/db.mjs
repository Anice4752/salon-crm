// Shared Postgres access for e2e tooling. Reads DATABASE_URL from ../server/.env.
// The connection string is never printed; SSL follows whatever the URL specifies.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import dotenv from 'dotenv';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../server/.env'), quiet: true });

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set (expected in server/.env)');
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });

export function query(sql, params = []) {
  return pool.query(sql, params);
}

export async function close() {
  await pool.end();
}
