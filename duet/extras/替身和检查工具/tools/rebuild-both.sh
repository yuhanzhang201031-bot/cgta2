#!/bin/bash
# 原底稿 + 新脚本 → build-base；改后的 → build-new。原底稿没有 mapFit.ts，把脚本里引用它的两行去掉
rm -rf /home/user/wbase/scripts/mapplay; cp -r /home/user/w/scripts/mapplay /home/user/wbase/scripts/; cp /home/user/w/scripts/big/far-rules.ts /home/user/wbase/scripts/big/
sed -i "/src\/shared\/mapFit/d; /mapFit as any/d" /home/user/wbase/scripts/mapplay/*.ts /home/user/wbase/scripts/big/far-rules.ts
/home/user/tools/build.sh /home/user/wbase /home/user/build-base; /home/user/tools/build.sh /home/user/w /home/user/build-new
