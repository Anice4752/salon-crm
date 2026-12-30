#!/bin/bash
# Whole Playwright suite on LOCAL throwaway databases, 7 copies side by side (never touches Neon).
# Needs the local Postgres: node C:/D_Drive/salon-crm-testdb/start.mjs    Usage: bash e2e/scripts/run-local.sh [extra playwright args, e.g. -g "@UX-"]
root="$(cd "$(dirname "$0")/../.." && pwd)"; B=postgres://postgres:postgres@localhost:5433; out="$root/e2e/test-results-logs"; mkdir -p "$out"
export LINE_CHANNEL_ACCESS_TOKEN= CLOUDINARY_URL=
sql(){ (cd "$root/server" && node --input-type=module -e "import pg from 'pg';const c=new pg.Client({connectionString:'$B/postgres'});await c.connect();for(const q of process.argv.slice(1))await c.query(q);await c.end()" "$@"); }
sql "DROP DATABASE IF EXISTS e2e_seed WITH (FORCE)" "CREATE DATABASE e2e_seed TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'" || exit 1
(cd "$root/server" && DATABASE_URL=$B/e2e_seed npm run -s db:demo >/dev/null) && (cd "$root/e2e" && DATABASE_URL=$B/e2e_seed node scripts/seed-scenarios.mjs >/dev/null) || exit 1
for i in 1 2 3 4 5 6 7; do sql "DROP DATABASE IF EXISTS e2e_$i WITH (FORCE)" "CREATE DATABASE e2e_$i TEMPLATE e2e_seed" || exit 1; done
run(){ local i=$1; shift; (cd "$root/e2e" && E2E_STACK=$i DATABASE_URL=$B/e2e_$i npx playwright test --reporter=list --pass-with-no-tests "$@" > "$out/$i.txt" 2>&1); }
# split by file, not --shard (it puts nearly every staff test in one shard); B = every UI file that is not in A
A='e2e.ui.(smoke|frontdesk)' B2='e2e.ui.(?!smoke|frontdesk)'
run 1 --project=staff-desktop "$A" "$@" & run 2 --project=staff-desktop "$B2" "$@" &
run 3 --project=staff-tablet "$A" "$@" & run 4 --project=staff-tablet "$B2" "$@" &
# one database each: together their bookings fill today's tables and the later tests find none free
run 5 --project=customer-mobile "$@" & run 6 --project=customer-desktop "$@" & run 7 --project=api "$@" &
wait
for i in 1 2 3 4 5 6 7; do echo "== part $i"; grep -E '^ +[0-9]+ (passed|failed|flaky|skipped|did not run)|^Error' "$out/$i.txt"; grep -E '^ +[0-9]+\) ' "$out/$i.txt" | sort -u; done
