#!/usr/bin/env bash
# Yerel Postgres'te şemayı sıfırdan kurar ve sunucu testlerini çalıştırır.
# Kullanım: PGHOST=/tmp PGPORT=5433 PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=${HAYYA_TEST_DB:-hayya_test}
psql -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists $DB" -c "create database $DB" >/dev/null
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests/supabase_stub.sql >/dev/null
for f in migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f" >/dev/null 2>&1 || { psql -v ON_ERROR_STOP=1 -d "$DB" -f "$f"; exit 1; }; done
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f seed.sql >/dev/null
psql -q -X -v ON_ERROR_STOP=1 -d "$DB" -o /dev/null -f tests/hayya_test.sql 2>&1 | sed -n 's/^.*NOTICE:  //p; /ERROR/p; /CONTEXT/p'
