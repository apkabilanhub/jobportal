#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to the PostgreSQL connection URL}"
backup_dir="${BACKUP_DIR:-./backups/postgres}"
umask 077
mkdir -p "$backup_dir"
chmod 700 "$backup_dir"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
backup_file="$backup_dir/talentra-$timestamp.dump"
pg_dump --format=custom --no-owner --file "$backup_file" "$DATABASE_URL"
pg_restore --list "$backup_file" >/dev/null

if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "$backup_file" > "$backup_file.sha256"
else
  shasum -a 256 "$backup_file" > "$backup_file.sha256"
fi

printf 'Verified backup: %s\n' "$backup_file"
