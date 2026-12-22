#!/usr/bin/env bash
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG="/dev/null"
: > "$LOG"

failures=0

mysql -e "DROP DATABASE IF EXISTS job_portal;" >> "$LOG" 2>&1 || failures=$((failures+1))
if ! mysql < "$ROOT/sql/01_schema.sql" >> "$LOG" 2>&1; then failures=$((failures+1)); fi
if ! mysql < "$ROOT/sql/02_seed.sql" >> "$LOG" 2>&1; then failures=$((failures+1)); fi

for cycle in "$ROOT"/qa_cycles/[0-9][0-9]_*.sql; do
    name="$(basename "$cycle" .sql)"
    if mysql -vvv < "$cycle" >> "$LOG" 2>&1; then
        echo "[PASS] $name"
        printf "[PASS] %s\n" "$name" >> "$LOG"
    else
        echo "[FAIL] $name"
        printf "[FAIL] %s\n" "$name" >> "$LOG"
        failures=$((failures+1))
    fi
done

if mysql < "$ROOT/tests/14_negative_tests.sql" >> "$LOG" 2>&1; then
    echo "[PASS] Negative edge-case regression"
    printf "[PASS] Negative edge-case regression\n" >> "$LOG"
else
    echo "[FAIL] Negative edge-case regression"
    printf "[FAIL] Negative edge-case regression\n" >> "$LOG"
    failures=$((failures+1))
fi

echo "Failures: $failures"
echo "Failures: $failures" >> "$LOG"
exit "$failures"
