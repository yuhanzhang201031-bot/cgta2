#!/bin/bash
# usage: runchecks.sh <root> <outfile>
cd "$1"; : > "$2"
while read f; do
  timeout 240 npx tsx "$f" > /tmp/ck.$$.log 2>&1; rc=$?
  echo "$rc $f $(tail -1 /tmp/ck.$$.log | cut -c1-120)" >> "$2"
done < /home/user/mt/checks.txt
