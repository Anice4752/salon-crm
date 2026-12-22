#!/bin/bash
# Whole Playwright suite on LOCAL throwaway databases, 3 copies side by side (never touches Neon).
# Needs the local Postgres: node C:/D_Drive/salon-crm-testdb/start.mjs    Usage: bash e2e/scripts/run-local.sh [extra playwright args, e.g. -g "@UX-"]
root="$(cd "$(dirname "$0")/../.." && pwd)"; B=postgres://postgres:postgres@localhost:5433; out="$root/e2e/test-results-logs"; mkdir -p "$out"
export LINE_CHANNEL_ACCESS_TOKEN= CLOUDINARY_URL=
sql(){ (cd "$root/server" && node --input-type=module -e "import pg from 'pg';const c=new pg.Client({connectionString:'$B/postgres'});await c.connect();for(const q of process.argv.slice(1))await c.query(q);await c.end()" "$@"); }
sql "DROP DATABASE IF EXISTS e2e_seed WITH (FORCE)" "CREATE DATABASE e2e_seed TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'" || exit 1
(cd "$root/server" && DATABASE_URL=$B/e2e_seed npm run -s db:demo >/dev/null) && (cd "$root/e2e" && DATABASE_URL=$B/e2e_seed node scripts/seed-scenarios.mjs >/dev/null) || exit 1
for i in 1 2 3; do sql "DROP DATABASE IF EXISTS e2e_$i WITH (FORCE)" "CREATE DATABASE e2e_$i TEMPLATE e2e_seed"; done
run(){ local i=$1; shift; (cd "$root/e2e" && E2E_STACK=$i DATABASE_URL=$B/e2e_$i npx playwright test --reporter=list "$@" > "$out/$i.txt" 2>&1); }
run 1 --project=staff-desktop "$@" & run 2 --project=staff-tablet "$@" & run 3 --project=customer-mobile --project=customer-desktop --project=api "$@" &
wait
for i in 1 2 3; do echo "== part $i"; grep -E '^ +[0-9]+ (passed|failed|flaky|skipped|did not run)|^Error' "$out/$i.txt"; grep -E '^ +[0-9]+\) ' "$out/$i.txt" | sort -u; done
