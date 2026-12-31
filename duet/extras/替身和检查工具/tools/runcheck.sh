#!/bin/bash
# runcheck.sh <build> <src-tree> <script-without-.js> <out>：替身环境下跑一个检查（import.meta.url 换成源码路径，顶层 await 包进 async 函数）
B=$1; S=$2; T=$3; O=$4
J=$B/scripts/$T.js; C=$B/scripts/$T.run.cjs
python3 - "$J" "$C" "$S/scripts/$T.ts" <<'P'
import sys,re
src=open(sys.argv[1]).read()
src=src.replace("import.meta.url","require('node:url').pathToFileURL(%r)"%sys.argv[3])
if re.search(r'^(?:[^\n]*[;{}\s])?await\s', src, re.M):
    src="(async () => {\n"+src+"\n})().catch((e) => { console.error(e); process.exit(1); });\n"
open(sys.argv[2],'w').write(src)
P
cd $B && NODE_PATH=/home/user/shim/node_modules MAPS_DIR=/home/user/maps timeout ${TO:-1800} node $C > $O 2>&1; echo "exit $?" >> $O
