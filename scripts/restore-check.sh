#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE=".env.production"
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE")
BACKUP_DIR="${BACKUP_DIR:-./backups}"
SCRATCH_DB="quran_restore_check"

DB_USER="$(grep -E '^PROD_DB_USER=' "$ENV_FILE" | head -n1 | cut -d= -f2-)"
LATEST="$(ls -1t "$BACKUP_DIR"/db-*.dump 2>/dev/null | head -n1 || true)"
[ -n "$LATEST" ] || { echo "No database backup found in $BACKUP_DIR" >&2; exit 1; }

echo "Restoring $LATEST into scratch database $SCRATCH_DB ..."
"${COMPOSE[@]}" exec -T db psql -U "$DB_USER" -d postgres -c "DROP DATABASE IF EXISTS $SCRATCH_DB;"
"${COMPOSE[@]}" exec -T db psql -U "$DB_USER" -d postgres -c "CREATE DATABASE $SCRATCH_DB;"
"${COMPOSE[@]}" exec -T db pg_restore -U "$DB_USER" -d "$SCRATCH_DB" --no-owner < "$LATEST"

for table in User Student Parent ClassSession MonthlyReport; do
  count="$("${COMPOSE[@]}" exec -T db psql -U "$DB_USER" -d "$SCRATCH_DB" -tAc "SELECT count(*) FROM \"$table\";")"
  echo "$table: $count rows"
done

"${COMPOSE[@]}" exec -T db psql -U "$DB_USER" -d postgres -c "DROP DATABASE $SCRATCH_DB;"
echo "Restore check passed."