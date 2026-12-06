#!/usr/bin/env bash
# Daily backup of the shop database + uploaded photos. Keeps 14 days.
# crontab -e   →   30 2 * * *  /Projects/shiva-Ganesh/deploy/backup-mongo.sh >> /var/log/shivaganesh-backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")/.."
DEST=/root/backups/shivaganesh; mkdir -p "$DEST"; TS=$(date +%F_%H%M)
set -a; . ./.env; set +a
docker compose exec -T mongo mongodump --quiet --archive --gzip \
  -u "$MONGO_ROOT_USER" -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin --db "$MONGO_DB" > "$DEST/db_$TS.archive.gz"
docker run --rm -v shivaganesh_uploads:/u:ro -v "$DEST":/b alpine tar czf "/b/uploads_$TS.tgz" -C /u .
find "$DEST" -type f -mtime +14 -delete
echo "$(date) backup ok: $DEST/db_$TS.archive.gz"
