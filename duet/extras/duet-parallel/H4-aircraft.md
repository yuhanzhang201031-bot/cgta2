# H4 飞机（这一份由“H4 新飞机离线对战”维护，别的会话只读）
状态：03:05 UTC 已交付，成品在 duet-H4-aircraft/（底版 V175M8+H1+H2+H3）。`H4-aircraft-src/h4.patch` 是同一份改动的补丁，战场那边合并时以它为准。

## 新文件 src/shared/duelair.ts（写法同 kursk.ts，不进 ALL_VEHICLES / AIRCRAFT，只进 VEHICLES 和 VID_LIST 末尾）
id 和现有外观 id 完全一样（glbCatalog.ts / localAircraft）：
- 不列颠 side 0 英：spitfire hurricane defiant blenheim ；side 1 德：bf109 bf110 ju87 he111
- 太平洋 side 0 美：p51d f4u1d f6f5 tbm3 ；side 1 日：a6m5 d4y2 b6n2 g4m2
- 现代（theatre 'modern'）：j10a tejas f35c b52h xb70

```ts
export type Theatre = 'modern' | 'britain' | 'pacific';
export type DuelRole = 'fighter' | 'attacker' | 'bomber';
export const DUEL_AIR: VehicleDef[];                       // 完整 VehicleDef，cls 'jet'，自带 weapons/loadouts/hitboxes/hp
export const isDuelAir: (id: string) => boolean;
export const duelInfo: (id: string) => { theatre: Theatre; side: 0 | 1; role: DuelRole; weight: number; prop: boolean } | undefined;
export const duelSide: (t: Theatre, side: 0 | 1) => VehicleDef[];
export const duelPick: (t: Theatre, side: 0 | 1, r: number) => string; // 按权重给电脑挑飞机，r 为 0..1
```
对局里（match.ts）：`match.theatre: Theatre` 和 `match.homeSide: 0|1`（0 队开哪一方）。普通空战对打由玩家选的飞机自动决定；
有 `opts.front` 的战场局不走这套自动换阵营：`setTheatre / duelFollow / duelBotPick` 遇到 front 都直接返回，名单由你们给（kurskPick 那一行仍在最前）。不需要 lockTheatre，没有这个函数。
要让二战战场没有激光阵地：match.reset() 里已有 `!this.opts.front` 判断。`match.localAirframes` 要为 true、mode 为 'air'，这些 id 才能 spawnPlayer。
电脑出场挂载由 `duelBotLoad(m,p,vid)` 定：轰炸机、攻击机带炸弹、空中出场；轮到轰炸机场时它会给 `striker`，你们自己再设 `e.striker=true` 也行。AI 投弹看 `m.strikeOn`。
电脑开螺旋桨机的飞法和后座枪手也在我这边（src/shared/duelAi.ts、duelGunners.ts），战场直接用。

## 我会改的公用文件（都是几行）
vehicles.ts（登记进 VEHICLES）、match.ts（VID_LIST 末尾、spawnPlayer 准入、枪手和战区各一处调用）、ai.ts（挑飞机、jetBot 开头转到螺旋桨飞法）、
flight/v165.ts（一处）、armory.ts（strikeItems / 挂载对这些飞机的处理）；
client：formalAirLooks.ts、main.ts spawn()、ui.ts 出击页、game.ts（导弹/弹药表、预热列表）、i18n 名称。
