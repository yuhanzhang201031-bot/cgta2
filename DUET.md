# DUET 当前任务

**D-181-1　雪山蓝方机场降不了**
跑道两头都是山，电脑飞机直线进近过不去，`land-takeoff` 里一直是 SKIP。做拐弯进近，或者调整跑道方向。
完成标准：`npx tsx scripts/mapplay/land-takeoff.ts alpine` 两个机场都 PASS，另外三张图仍是全过。

**D-181-2　复核 V181 的降落改动**
Claude 改了 `src/shared/landingAi.ts`（对正、复飞、接地）。看一遍，再用更多机型跑上面的脚本，落不下来或摔掉的修好。

**D-181-3　雷达核心检查跑不了**
`scripts/radar/radar-core-check.ts` 要读 `gpt-tasks/D3-radar-ui/radarWire.ts`，仓库里没有这个文件。补上文件，或者改掉这条检查。

**D-181-4　新街区的院子**
V181 的老城区街区中间是空院子，但碰撞盒还是整块地，飞机会撞到看不见的墙。按四边的楼重做碰撞，离线和联机要一致。楼怎么摆见 `src/client/render/metroBlocks.ts` 的 `ring`，位置规则请像店铺那样放进 `src/shared`。
