#!/usr/bin/env bash
# 预演：把座舱补丁 + 新机面板合成到 V164 参考版 flightPanel.ts 上检查。
# 用法: dryrun-cockpit.sh <交接包解压目录> <steel-horizon 目录>
# 只检查 src/client/render/ 下的文件；hud.ts、flightPractice.ts 不在交接包里，查不了。
set -euo pipefail
H=$1; S=$2; W=$(mktemp -d)
mkdir -p "$W/src/client/render"; cd "$W"; git init -q
cp "$H/cockpit/V164-reference/render/flightPanel.ts" src/client/render/
echo "参考版 flightPanel.ts blob: $(git hash-object src/client/render/flightPanel.ts)（补丁基线应为 6d64b27…）"
git apply --check -v --include='src/client/render/*' "$S/integration/cockpit-panels-50.patch"
git apply --include='src/client/render/*' "$S/integration/cockpit-panels-50.patch"
for f in galleryCabin galleryCabinFaces galleryControls; do cmp src/client/render/$f.ts "$S/cockpit-panels/src/$f.ts"; done
cmp src/client/render/galleryCabinNewJets.ts "$S/new-jets/cockpit/galleryCabinNewJets.ts"
echo "合成补丁可应用，内容与两边交付文件一致。临时目录: $W"
