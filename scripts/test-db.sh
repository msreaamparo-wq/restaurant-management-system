#!/usr/bin/env bash
# Applies all migrations + seed to a throwaway local PostgreSQL database and
# runs the authorization test matrix. Requires a local PostgreSQL 15+ server.
set -euo pipefail
DB=${DB:-restaurant_test}
PSQL=${PSQL:-psql}
cd "$(dirname "$0")/.."
dropdb --if-exists "$DB" && createdb "$DB"
for f in supabase/tests/00_supabase_stub.sql supabase/migrations/*.sql supabase/seed.sql supabase/tests/01_authorization_matrix.sql; do
  echo "== $f"
  $PSQL -q -t -v ON_ERROR_STOP=1 -d "$DB" -f "$f"
done
