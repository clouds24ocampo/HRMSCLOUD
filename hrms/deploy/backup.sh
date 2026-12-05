#!/usr/bin/env bash
# Nightly backup of the database and the uploaded files. Keeps the newest 14 copies.
#   crontab -e  ->  15 2 * * * bash ~/HRMSCLOUD/hrms/deploy/backup.sh >> /var/log/hrms-backup.log 2>&1
# Then copy BACKUP_DIR off this server (another machine or cloud storage): a backup on the same disk is lost with the disk.
set -euo pipefail
cd "$(dirname "$0")/.."
BACKUP_DIR="${BACKUP_DIR:-$HOME/hrms-backups}"
KEEP="${KEEP:-14}"
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file .env.production)
stamp="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"
umask 077

"${COMPOSE[@]}" exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$BACKUP_DIR/db-$stamp.sql.gz"
"${COMPOSE[@]}" exec -T app tar -C /data -cz storage > "$BACKUP_DIR/storage-$stamp.tar.gz"

# A backup that is empty or not a real archive is worse than none: fail loudly.
gzip -t "$BACKUP_DIR/db-$stamp.sql.gz"
gzip -t "$BACKUP_DIR/storage-$stamp.tar.gz"
[ "$(stat -c %s "$BACKUP_DIR/db-$stamp.sql.gz")" -gt 1000 ] || { echo "backup $stamp: database dump is too small" >&2; exit 1; }

ls -1t "$BACKUP_DIR"/db-*.sql.gz | tail -n +$((KEEP + 1)) | xargs -r rm --
ls -1t "$BACKUP_DIR"/storage-*.tar.gz | tail -n +$((KEEP + 1)) | xargs -r rm --
echo "backup $stamp ok -> $BACKUP_DIR"
