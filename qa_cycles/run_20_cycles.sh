#!/usr/bin/env bash
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TEST_DATABASE="talentra_qa_$(date +%Y%m%d_%H%M%S)_${RANDOM}_$$"
LOG="${TMPDIR:-/tmp}/${TEST_DATABASE}.log"
export MYSQL_PWD="${MYSQL_PASSWORD:-}"
MYSQL_CMD=(mysql --protocol=tcp -h "${MYSQL_HOST:-127.0.0.1}" -P "${MYSQL_PORT:-3306}" -u "${MYSQL_USER:-root}")

failures=0

cleanup() {
    "${MYSQL_CMD[@]}" -e "DROP DATABASE IF EXISTS ${TEST_DATABASE};" >/dev/null 2>&1 || true
}
trap cleanup EXIT

if ! "${MYSQL_CMD[@]}" -Nse "SELECT 1" >/dev/null 2>&1; then
    echo "Could not connect to the configured MySQL server."
    exit 1
fi

if ! "${MYSQL_CMD[@]}" -Nse "SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name = '${TEST_DATABASE}'" | grep -qx '0'; then
    echo "The generated QA schema already exists; refusing to overwrite it."
    exit 1
fi

: > "$LOG"
echo "Job Portal 20-Cycle QA Suite"
echo "Using isolated schema: ${TEST_DATABASE}"

run_step() {
    local name="$1"
    local file="$2"
    if sed "s/job_portal/${TEST_DATABASE}/g" "$file" | "${MYSQL_CMD[@]}" -vvv >> "$LOG" 2>&1; then
        echo "[PASS] ${name}"
    else
        echo "[FAIL] ${name}"
        failures=$((failures + 1))
    fi
}

run_step "Schema setup" "$ROOT/sql/01_schema.sql"
run_step "Seed demonstration data" "$ROOT/sql/02_seed.sql"

for cycle in "$ROOT"/qa_cycles/[0-9][0-9]_*.sql; do
    run_step "$(basename "$cycle" .sql)" "$cycle"
done

run_step "Negative edge-case regression" "$ROOT/tests/14_negative_tests.sql"

echo "Failures: ${failures}"
if (( failures > 0 )); then
    echo "Recent SQL output (${LOG}):"
    tail -n 60 "$LOG"
fi
exit "$failures"
