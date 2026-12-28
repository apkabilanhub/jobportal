#!/usr/bin/env bash
set -euo pipefail
umask 077

database="${DB_NAME:-job_portal}"
[[ "$database" =~ ^[A-Za-z0-9_]+$ ]] || { echo 'Invalid database name' >&2; exit 2; }
directory="${BACKUP_DIR:-./backups/mysql}"
mkdir -p "$directory"
chmod 700 "$directory"
stamp="$(date -u +%Y%m%dT%H%M%SZ)-$$"
temporary="$(mktemp "$directory/.talentra-XXXXXX")"
trap 'rm -f "$temporary"' EXIT
export MYSQL_PWD="${DB_PASSWORD:-}"
options=(--host="${DB_HOST:-127.0.0.1}" --port="${DB_PORT:-3306}" --user="${DB_USER:-root}")
if [[ "${DB_SSL:-false}" == true ]]; then
  options+=(--ssl-mode=VERIFY_IDENTITY)
  if [[ -n "${DB_SSL_CA:-}" ]]; then options+=(--ssl-ca="$DB_SSL_CA"); fi
fi
mysqldump "${options[@]}" --single-transaction --routines --triggers --no-tablespaces \
  --set-gtid-purged=OFF "$database" > "$temporary"
[[ -s "$temporary" ]] || { echo 'Empty backup' >&2; exit 1; }
file="talentra-$stamp.sql"
mv "$temporary" "$directory/$file"
if command -v sha256sum >/dev/null 2>&1; then
  (cd "$directory" && sha256sum "$file" > "$file.sha256" && sha256sum -c "$file.sha256")
else
  (cd "$directory" && shasum -a 256 "$file" > "$file.sha256" && shasum -a 256 -c "$file.sha256")
fi
printf 'Backup and checksum saved to %s/%s\n' "$directory" "$file"
