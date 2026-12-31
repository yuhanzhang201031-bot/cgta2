#!/bin/bash
# build.sh <源码目录> <输出目录>：用全局 tsc 编成 CommonJS（three 用替身）
S=$1; O=$2
sed "s#/home/user/w#$S#g; s#/home/user/build#$O#g" /home/user/stub/tsconfig.emit.json > /tmp/tsc-$$.json
rm -rf $O; tsc -p /tmp/tsc-$$.json > $O.tsc.txt 2>&1; echo "$(grep -c 'error TS' $O.tsc.txt) tsc messages (stubbed types)"
