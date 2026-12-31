#!/usr/bin/env bash
# Turn one clean Vite client build into a user-ready portable ZIP.
# Usage: bash scripts/pack-offline.sh /tmp/sh-build /tmp/Steel-Horizon-Offline
set -euo pipefail
input=$(realpath "${1:?pass the clean Vite client build directory}")
dir=$(realpath -m "${2:?pass an empty staging directory (typically in /tmp)}")
repo=$(cd "$(dirname "$0")/.." && pwd)
if [[ -e "$dir.zip" || -d "$dir" ]] || [[ "$input" == "$dir" || "$input" == "$dir/"* ]]; then
  echo "Use a fresh staging directory outside the input build." >&2
  exit 2
fi
mkdir -p "$dir"
node "$repo/scripts/pack-offline.mjs" "$input" "$dir/Steel Horizon Offline.html" | tee "$dir/Build-info.json"
cp "$repo/scripts/offline-readme.txt" "$dir/START-HERE.txt"
cp "$repo/licenses/three.txt" "$dir/Three.js-MIT.txt"
# every licence the game shows in its credits list, and the open-source model list, travel with the package
mkdir -p "$dir/licenses"
cp "$repo"/licenses/*.txt "$repo"/licenses/OPEN-SOURCE-MODELS.json "$dir/licenses/"
# The portable game entry has a different filename than the hosted game.
mkdir -p "$dir/exhibits"
for exhibit in me262 f4c archive; do
  sed 's%href="../index.html" id=back%href="../Steel Horizon Offline.html" id=back%' "$input/exhibits/$exhibit.html" > "$dir/exhibits/$exhibit.html"
  grep -Fq 'href="../Steel Horizon Offline.html" id=back' "$dir/exhibits/$exhibit.html"
done
# Keep exhibits as leaf files, not part of the offline startup JavaScript.
mkdir -p "$dir/exhibits/models"
for exhibit in j5 mig15bis f104c britannia; do
  cp "$input/exhibits/models/$exhibit.html" "$dir/exhibits/models/$exhibit.html"
done
(cd "$dir" && export TZ=UTC && touch -t 200001010000 ./* ./exhibits/* ./exhibits/models/*.html ./licenses/* && zip -X -q "$dir.zip" "Steel Horizon Offline.html" Build-info.json Three.js-MIT.txt "START-HERE.txt" exhibits/*.html exhibits/models/*.html licenses/*)
unzip -tq "$dir.zip"
ls -lh "$dir.zip"
