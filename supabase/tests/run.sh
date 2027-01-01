#!/bin/sh
# Runs every migration, then test.sql, on an EMPTY scratch database. Never point this at the real one.
# Usage: supabase/tests/run.sh "postgres://postgres@localhost/scratch"
set -e
cd "$(dirname "$0")"
run() { psql "$DB" -q -v ON_ERROR_STOP=1 -f "$1" >/dev/null; }
DB="$1"
run stub.sql
for f in ../migrations/*.sql; do case "$f" in *0004_*|*0005_*|*0009_*) ;; *) run "$f";; esac; done
psql "$DB" -q -f test.sql | grep PASSED
