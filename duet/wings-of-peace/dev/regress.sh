#!/usr/bin/env bash
# Run every headless regression script; write one log per script into $1 and a summary line per script.
set -u
OUT=${1:?usage: dev/regress.sh <log dir>}
mkdir -p "$OUT"
cd "$(dirname "$0")/.."
: > "$OUT/summary.txt"
for t in simtest collisiontest gunnerytest navaltest newships penetrationtest i18ncheck machtest airbottest airsynctest energytest airbraketest superhit todcheck roadcheck mapcheck navtest shipbots aircap airfight; do
  # air capture plays 5 minutes per map here (15 by default) to keep the run under half an hour; the ship battles run
  # three seeds side by side and need longer than the default limit
  args=(); lim=900
  if [ "$t" = aircap ]; then args=(300); lim=1500; fi
  if [ "$t" = shipbots ]; then lim=1500; fi
  timeout "$lim" npx tsx "scripts/$t.ts" "${args[@]}" > "$OUT/$t.log" 2>&1
  code=$?
  fails=$(grep -c -E '\bFAIL\b' "$OUT/$t.log")
  echo "$t exit=$code FAIL-lines=$fails" | tee -a "$OUT/summary.txt"
done
