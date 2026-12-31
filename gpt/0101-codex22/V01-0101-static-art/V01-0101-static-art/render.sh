#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
export TMPDIR="$PWD" MAGICK_TEMPORARY_PATH="$PWD" OMP_NUM_THREADS=3 OMP_WAIT_POLICY=PASSIVE
width="${1:-1920}"
if [[ ! "$width" =~ ^[1-9][0-9]{2,3}$ ]] || ((width%16 || width<320 || width>1920)); then
    echo "Use a width in [320,1920] divisible by 16." >&2
    exit 1
fi
size="$width"x"$((width*9/16))"
g++ -O3 -std=c++17 -Wall -Wextra -fopenmp sky.cpp -o .windward
for light in day dusk; do
    for layer in high middle low; do
        echo "Rendering $light $layer ($size)" >&2
        ./.windward "$light" "$layer" "$width" | magick -size "$size" -depth 8 rgba:- \
            -quality 90 -define webp:method=5 -define webp:alpha-quality=83 "$light-$layer.webp"
    done
    ./.windward "$light" sky "$width" | magick -size "$size" -depth 8 rgba:- \
        "$light-high.webp" -compose Over -composite "$light-middle.webp" -composite \
        "$light-low.webp" -composite -alpha off -sampling-factor 4:4:4 -quality 91 "$light.jpg"
done
