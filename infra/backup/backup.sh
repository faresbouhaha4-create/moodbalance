#!/bin/sh
# Logical PostgreSQL backup, encrypted with a passphrase (AES256 via GnuPG), with rotation.
# Journal/notes are already encrypted at field level; this adds encryption of the whole dump.
# Restore: gpg -d FILE.sql.gz.gpg | gunzip | psql "$DATABASE_URL"
set -eu
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
OUT="/backups/moodbalance-$STAMP.sql.gz"

if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
  echo "BACKUP_PASSPHRASE is not set: refusing to write an unencrypted backup" >&2
  exit 1
fi

pg_dump --no-owner --no-privileges | gzip -9 > "$OUT"
gpg --batch --yes --pinentry-mode loopback --passphrase "$BACKUP_PASSPHRASE" --symmetric --cipher-algo AES256 -o "$OUT.gpg" "$OUT"
rm -f "$OUT"
find /backups -name 'moodbalance-*.sql.gz.gpg' -mtime +"${RETENTION_DAYS:-30}" -delete
echo "backup ok: $OUT.gpg"
