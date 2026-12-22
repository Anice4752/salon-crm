// Install / ops scripts (Task 2 findings BUG-01, BUG-02), as repeatable tests in the browserless `api` project.
// Neither test writes to the database:
//  - BUG-01 runs seed.js against a DATABASE_URL that points nowhere (127.0.0.1:1), so a working seed can
//    only fail to connect; dotenv never overrides a variable that is already set, so server/.env is not used.
//  - BUG-02 runs one read-only `SELECT 1` through the server's own pool (server/src/db/pool.js).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '../fixtures.mjs';

const SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'server');
const run = (args, env = {}) => spawnSync(process.execPath, args, {
  cwd: SERVER, env: { ...process.env, LINE_CHANNEL_ACCESS_TOKEN: '', CLOUDINARY_URL: '', ...env }, encoding: 'utf8', timeout: 60_000,
});

test.describe('install and ops scripts', () => {
  test('running `node src/db/seed.js` (what `npm run db:seed` does) really runs the seed on this OS, not a silent no-op @BUG-01', async () => {
    const r = run(['src/db/seed.js'], { DATABASE_URL: 'postgres://nobody:none@127.0.0.1:1/none' });
    const out = `${r.stdout}\n${r.stderr}`;
    // a working script either inserts ("Seed data inserted") or, with this dead URL, fails to connect;
    // the bug: the "am I the main module?" guard compares file:// URLs wrongly on Windows, so nothing runs
    // and the process exits 0 with no output at all
    expect(out, `seed.js exited ${r.status} and printed nothing: the main-module guard at the end of server/src/db/seed.js never fired`)
      .toMatch(/Seed data inserted|ECONNREFUSED|connect/i);
  });

  test('the DB pool sets the Thai time zone without overlapping the first query (no pg DeprecationWarning) @BUG-02', async () => {
    const r = run(['--input-type=module', '-e',
      "const { pool } = await import('./src/db/pool.js'); const { rows } = await pool.query('SELECT 1 AS ok'); console.log(JSON.stringify(rows)); await pool.end();"]);
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('[{"ok":1}]');
    expect(r.stderr, 'pool.on("connect") fires SET TIME ZONE without awaiting it, so the first query overlaps it').not.toMatch(/already executing a query/);
  });
});
