#!/bin/bash
# usage: run_game.sh id [sample]
cd /home/user/w2/m/Steel-Horizon-V165-merged-1223
SRC=$PWD/src OUT=/home/user/w2/exp SIM=$PWD/gl-export/sim.ts timeout 300 npx tsx gl-export/export.mts $1 ${2:-level} 2>&1|tail -1
cd /home/user/w2/tools && xvfb-run -a python3 game_render.py /home/user/w2/exp $1 /home/user/w2/game-$1
