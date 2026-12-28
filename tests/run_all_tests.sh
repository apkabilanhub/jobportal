#!/usr/bin/env bash
set -uo pipefail
umask 077

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TEST_DATABASE="talentra_test_$(date +%Y%m%d_%H%M%S)_${RANDOM}_$$"
LOG="${TMPDIR:-/tmp}/${TEST_DATABASE}.log"
export MYSQL_PWD="${MYSQL_PASSWORD:-}"
MYSQL_CMD=(mysql --protocol=tcp -h "${MYSQL_HOST:-127.0.0.1}" -P "${MYSQL_PORT:-3306}" -u "${MYSQL_USER:-root}")

failures=0

cleanup() {
    "${MYSQL_CMD[@]}" -e "DROP DATABASE IF EXISTS ${TEST_DATABASE};" >/dev/null 2>&1 || true
}
if ! "${MYSQL_CMD[@]}" -Nse "SELECT 1" >/dev/null 2>&1; then
    echo "Could not connect to the configured MySQL server."
    exit 1
fi

# Create the schema atomically. Cleanup must only remove a schema created here.
if ! "${MYSQL_CMD[@]}" -e "CREATE DATABASE \`${TEST_DATABASE}\`" >/dev/null 2>&1; then
    echo "Could not create an isolated test schema. No existing schema was changed."
    exit 1
fi
trap cleanup EXIT

: > "$LOG"
echo "Job Portal Database Test Suite"
echo "Using isolated schema: ${TEST_DATABASE}"
echo "Started: $(date)"

run_step() {
    local name="$1"
    local file="$2"
    local start
    start=$(date +%s)
    if sed "s/job_portal/${TEST_DATABASE}/g" "$file" | "${MYSQL_CMD[@]}" -vvv >> "$LOG" 2>&1; then
        echo "[PASS] ${name} ($(( $(date +%s) - start ))s)"
    else
        echo "[FAIL] ${name} ($(( $(date +%s) - start ))s)"
        failures=$((failures + 1))
    fi
}

for migration in "$ROOT"/sql/[0-9][0-9]_*.sql; do
    run_step "$(basename "$migration" .sql)" "$migration"
done

if (( failures > 0 )); then
    echo "Database setup failed. Recent output (${LOG})"
    tail -n 60 "$LOG"
    exit 1
fi

for test_file in "$ROOT"/tests/[0-9][0-9]_*.sql; do
    run_step "$(basename "$test_file" .sql)" "$test_file"
done

echo "Finished: $(date)"
echo "Failures: ${failures}"
if (( failures > 0 )); then
    echo "Recent SQL output (${LOG}):"
    tail -n 60 "$LOG"
else
    rm -f "$LOG"
fi
exit "$failures"
