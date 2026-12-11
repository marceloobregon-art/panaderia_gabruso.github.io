#!/usr/bin/env bash
# Crea una base limpia, aplica TODAS las migraciones en orden y corre las pruebas.
# Variables: PGHOST, PGPORT, PGUSER, PGPASSWORD (las define el workflow de CI).
set -euo pipefail
cd "$(dirname "$0")/../.."
BD="${BD_PRUEBAS:-gabruso_pruebas}"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $BD" -c "create database $BD"
# pg_cron no existe en un PostgreSQL normal: 00_entorno_supabase.sql trae un cron.schedule()
# simulado, así que solo se omite la línea "create extension pg_cron".
correr() {
  echo "→ $1"
  sed '/create extension if not exists pg_cron/d' "$1" |
    PGOPTIONS='-c client_min_messages=error' psql -v ON_ERROR_STOP=1 -q -d "$BD" -f - > /dev/null
}
correr tests/sql/00_entorno_supabase.sql
for f in sql/0*.sql; do correr "$f"; done
echo "→ tests/sql/pruebas_bd.sql"
psql -v ON_ERROR_STOP=1 -q -d "$BD" -f tests/sql/pruebas_bd.sql 2>&1 | sed 's/^psql:[^:]*:[0-9]*: //; s/^NOTICE:  //'
