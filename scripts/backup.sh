#!/usr/bin/env bash
# Backs up the production database and the private report PDFs.
# Run from cron on the server, then copy ./backups OFF the server (see docs/DEPLOYMENT.md).
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE=".env.production"
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE")
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"

env_value() { grep -E "^$1=" "$ENV_FILE" | head -n1 | cut -d= -f2-; }
DB_USER="$(env_value PROD_DB_USER)"
[ -n "$DB_USER" ] || { echo "PROD_DB_USER not found in $ENV_FILE" >&2; exit 1; }

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR"
umask 077

DB_FILE="$BACKUP_DIR/db-$STAMP.dump"
FILES_FILE="$BACKUP_DIR/reports-$STAMP.tar.gz"

"${COMPOSE[@]}" exec -T db pg_dump -U "$DB_USER" -d quran_academy_prod -Fc > "$DB_FILE"
"${COMPOSE[@]}" exec -T app tar czf - -C /app .private-storage > "$FILES_FILE"

if [ ! -s "$DB_FILE" ] || [ ! -s "$FILES_FILE" ]; then
  echo "Backup produced an empty file; removing it" >&2
  rm -f "$DB_FILE" "$FILES_FILE"
  exit 1
fi

find "$BACKUP_DIR" -type f \( -name 'db-*.dump' -o -name 'reports-*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete
echo "Backup written: $DB_FILE and $FILES_FILE"