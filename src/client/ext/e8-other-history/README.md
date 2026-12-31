# 《和平之翼》 E8　非美、非苏历史飞机机身

补丁基线为用户提供的 Wings-of-Peace-Merged-Source.zip v0。文件大小 21,972,211 字节， SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。原档 1,018 个 ZIP 条目均通过 CRC 检查。仅把美术构建和静态展馆所需文件复制到隔离目录。

## 覆盖范围

- 29 个历史外观配置，来自 v0 `restoredJets` 对应的候选集。优先处理 Me 262 A-1a、He 162 A-2、Gloster E.28/39 两期、橘花及 Ar 234 B-2，另含 23 个同入口配置。早晚期 W4041/G 是同一架飞机的两个时点。逐项 ID、来源和验收数据见 SOURCES.md 与 ACCEPTANCE.md。
- 原档案馆入口另有 Me 262 和歼-5 两个独立展示页。前者与机型列表重合，后者只有展品改动。对照图共 31 页，页数不能用作独立机型数量。
- 保留 v0 原网格、坐标和原有分组。未接触 E9 的 Cold War 清单或 E6、E7 机型。另走 `heritageCatalog` 的 Meteor F.8、Mirage IIIC 已有独立外观，不在本次适配范围。未移植第三方整机，未新增可驾驶机型。

## 供主合并方审查

所有实际新增文件均位于 `src/client/ext/e8-other-history/`。解压后尚未激活。以下三个补丁可分别审核。先在 v0 副本根目录执行检查，确认与其他组的共同入口无冲突后再应用。

```sh
P=src/client/ext/e8-other-history/review
git apply --check "$P/buildJet.diff" "$P/exhibit-me262.diff" "$P/exhibit-j5.diff"
git apply "$P/buildJet.diff" "$P/exhibit-me262.diff" "$P/exhibit-j5.diff"
```

- `review/buildJet.diff` 在现有 `src/client/ext/newjets/buildJet.js` 增加一个导入，记录原壳体引用，在原造型完成、按材质合批前仅将清单内的机身改为独立绘制。其他机型仍走原合批路径。若 E6、E7 同时适配此处，主合并方只需保留一份壳体引用并按 ID 分派，避免对同一曲面重复绘制。
- `review/exhibit-me262.diff` 供 `public/exhibits/me262.html` 使用。在原画布深度测试中为 v0 的前 4,464 个机身顶点所构成的三角面加双侧投影。保留原顶点、面和按钮。两档图面为 2000×360 和 500×90。
- `review/exhibit-j5.diff` 供 `public/exhibits/models/j5.html` 使用。仅为 v0 第 0 个机身网格和第 21 个原机号网格选择专用着色。根据画面尺度淡化微小标记。原模型数据保留。两个展品的固定索引仅对 v0 验证，重新导出模型后须核对。
- 回退时对已应用补丁执行同一组 `git apply -R`。如果已手工与别组适配合并，按上述改动点移除 E8 调用。独立文件在无引用时不自行运行。

## 绘制与兼容

`schemes.js` 保存各配置的绘制位置、色区及表面处理。`badges.js` 用矢量路径绘制机身图案和数字。`paint.js` 根据原轮廓生成确定性蒙皮，叠加拼色、明暗、细线和局部磨损。`index.js` 只给原机身添加 UV 和材质并平滑贴图接缝，未增加三角面。沿用 v0 的机头 +Z、上方 +Y 和原始比例。所有位置参数仅为原网格上的绘画坐标。

早期六个配置使用 2048×768 画布，其余为 1024×384。每个外观实例的近远两档共享一张 sRGB 纹理及材质，保留原几何 LOD，远处由 mipmap 过滤。纹理随材质释放。实测隔离近景各多一次绘制调用。缺少 DOM 或 Path2D.roundRect 时构建器保留 v0 机身。材质名仍为 `jet:paint`，目标是工厂涂装，其他自定义皮肤不强制叠印。

## 复核入口

1. 只在隔离 v0 外观副本应用通过审核的补丁。使用本项目已有 Three.js 0.186.1，无新增项目依赖。
2. 用仅提供静态文件的本机 HTTP 服务从副本根目录打开 `/src/client/ext/e8-other-history/tests/check.html`。测试页直接引入原外形模块与 Three.js，根目录需可访问 `node_modules/three`。不需要启动游戏。报告含 29 个配置、每项近远各一张图，页面状态为 `data-status="pass"` 表示结构及渲染检查通过。
3. 打开 `/public/exhibits/archive.html`，点击 Me 262 和歼-5 卡片。逐一切换视角，缩放、拖动、返回目录，核对与独立图包的差异。未更改档案馆卡片缩略图或介绍文字。

已完成和未验证范围详见 ACCEPTANCE.md。
