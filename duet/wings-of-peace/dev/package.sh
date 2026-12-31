#!/usr/bin/env bash
# Package the committed HEAD plus the current production build (dist/) as <work>/steel-horizon-latest.zip, with
# VERSION.txt, and a git bundle of the full history. Optionally copy both, with the docs, into a delivery folder.
# Usage: bash dev/package.sh <work dir> [delivery dir]
set -euo pipefail
S=${1:?usage: dev/package.sh <work dir> [delivery dir]}
D=${2:-}
cd "$(dirname "$0")/.."
[ -d dist/client ] || { echo "build first (npm run build)"; exit 1; }
mkdir -p "$S"
rm -rf -- "${S:?}/steel-horizon-latest" "${S:?}/steel-horizon-latest.zip"
mkdir -p "$S/steel-horizon-latest"
git archive HEAD | tar -x -C "$S/steel-horizon-latest"
cp -r dist "$S/steel-horizon-latest/"
git log -1 --format='%h %ad %s' --date=iso > "$S/steel-horizon-latest/VERSION.txt"
(cd "$S" && zip -qr steel-horizon-latest.zip steel-horizon-latest)
git bundle create "$S/hist.bundle" --all 2>/dev/null
if [ -n "$D" ]; then
  cp "$S/steel-horizon-latest.zip" "$D/"
  cp "$S/hist.bundle" "$D/steel-horizon-history.bundle"
  cp CHANGELOG.md REBUILD_REPORT.md "$D/"
  { echo "steel-horizon-latest.zip: $(cat "$S/steel-horizon-latest/VERSION.txt")"
    echo "The 2026-11-07 zip is the original delivery; the latest zip is rebuilt after each improvement pass."; } > "$D/LATEST.txt"
fi
ls -la "$S/steel-horizon-latest.zip"
