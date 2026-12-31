#!/bin/bash
# usage: runtests.sh <root> <outdir>
root=$1; out=$2; mkdir -p $out
for t in navaltest newships gunnerytest superhit horizon-front-art-check survey-deck-check fremm-stern-margin-check type055-stern-finish-check workboats-track-check v138-workboat-entry-check penetrationtest collisiontest simtest workboat-wake-check carrier-art-check; do
  f=$root/scripts/$t.ts; [ -f $f ] || continue
  ( cd $root && timeout 240 npx tsx scripts/$t.ts > $out/$t.log 2>&1; echo "$t exit $?" >> $out/summary.txt )
done
