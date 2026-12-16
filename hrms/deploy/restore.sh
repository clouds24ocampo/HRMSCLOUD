#!/usr/bin/env bash
# Restore a backup made by deploy/backup.sh into the production database.
# Stops the app first so nothing writes during the restore. Run on the server:
#   bash deploy/restore.sh ~/hrms-backups/db-YYYYmmdd-HHMMSS.sql.gz
set -euo pipefail
cd "$(dirname "$0")/.."
dump="${1:-}"
[ -n "$dump" ] && [ -f "$dump" ] || { echo "usage: bash deploy/restore.sh /path/to/db-YYYYMMDD-HHMMSS.sql.gz" >&2; exit 1; }
gzip -t "$dump"
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file .env.production)
"${COMPOSE[@]}" stop app
"${COMPOSE[@]}" exec -T db sh -c 'dropdb -U "$POSTGRES_USER" --force --if-exists "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
gzip -dc "$dump" | "${COMPOSE[@]}" exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1'
"${COMPOSE[@]}" start app
echo "restored $dump"
