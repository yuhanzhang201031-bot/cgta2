#!/bin/bash
# usage: runchecks.sh <dir> <tag>
cd "$1"
for f in air-family-check air-art-check heritage-museum-check practice-drag-rate-check lobby-exhibit-check ground-service-check wing-art-fixture-check; do
  timeout 600 npx tsx scripts/$f.ts > /home/user/work/chk-$2-$f.log 2>&1; echo "$f exit=$?"
done
for t in test:sim; do timeout 600 npm run -s $t > /home/user/work/chk-$2-sim.log 2>&1; echo "$t exit=$?"; done
