#!/usr/bin/env bash
# The one list of web checks. CI (ci.yml) and deploy-web.yml both call this.
# Runs from anywhere. Runs every check, then exits 1 and names each one that failed.
# Pure checks only: no database, no keys. Never add a verify*.mts here (they write to the real database).
set -euo pipefail
cd "$(dirname "$0")/.."

failed=()
run() {
  local name=$1
  shift
  echo "== $name"
  if "$@"; then
    echo "ok   $name"
  else
    echo "FAIL $name"
    if [ -n "${GITHUB_ACTIONS:-}" ]; then echo "::error::web check failed: $name"; fi
    failed+=("$name")
  fi
}

run "tsc" npx tsc --noEmit --incremental false

for f in scripts/*_unit.mts scripts/settings_groups.mts; do
  run "$f" npx tsx "$f"
done

# These four read dates, so they must also pass in a zone ahead of UTC and one behind it.
for tz in Asia/Karachi America/Los_Angeles; do
  for n in metrics home replies metricsformat; do
    run "scripts/${n}_unit.mts (TZ=$tz)" env TZ="$tz" npx tsx "scripts/${n}_unit.mts"
  done
done

if [ "${#failed[@]}" -gt 0 ]; then
  echo
  echo "FAILED ${#failed[@]} check(s):"
  printf '  %s\n' "${failed[@]}"
  exit 1
fi
echo
echo "All web checks passed."
