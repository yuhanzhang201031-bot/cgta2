# H4 两个战场（不列颠、硫磺岛）：状态和会改的公用文件
状态：已交付（2026-12-27），成品在 duet-H4-battlefields/H4-两个战场.zip，叠在 H1、H2、H3、H4 飞机之后。
补丁：H4-battlefields-src/wip.patch（只有我的改动，基底是上面那一叠）。

新文件：src/shared/airfront.ts、airfrontMaps.ts、fronts.ts；src/client/airfrontWords.ts、airfrontBrief.ts、airfrontScenery.ts、airfront/（GitHub 铁塔，Apache-2.0，SOURCES.md）；scripts/airfront-check.ts
公用文件（都是几行）：src/shared/kursk.ts、maps.ts、room.ts、match.ts、ai.ts；src/client/ui.ts、missionShelf.ts、main.ts、game.ts、lang/data_zh.ts、lang/data_ja.ts
飞机名单、阵营、权重都从 duelair.ts 读，没有第二套数值。
