# E1 美术来源与使用记录

## 唯一底稿

- 用户提供的 Wings-of-Peace-Merged-Source.zip，v0，21,972,211 字节。Library ID `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`，文件 ID `file_00000000a7c09211ba12b1843fbc60a1`。
- SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。解包前与出包时复核，1,018 项 ZIP CRC 均通过。
- 原作作者与既有许可按用户底稿内的署名和许可证保留。本组只在用户项目内按委托取用展示片段，不另行宣称有公开分发原件或既有模型的许可。原始美术文件均不随补丁分发。
- 画面文件清单见同目录 v0.json，键名相对 src/client/。启动时逐项核对 SHA-256。型号标识另核对过原包内的 src/client/flightRoster.ts 名称与美术关联。未将其纳入预览依赖。

| 组内样板 | v0 画面出处 | 新增来源与署名 | 许可证、义务与取舍 |
|---|---|---|---|
| f14d | render/models_air.ts 的 F14 轮廓，render/airFinish.ts 的 f14 分区 | E1 自绘，ornament.js 的 medallion | 保留 v0 归属，无外部模型版权条款；自绘双圆口、分色面、内圈弧纹以适配对称原位 |
| su35 | render/models_air.ts 的 shapeStudies.su35，render/airFinish.ts 的 su35 分区 | E1 自绘，ornament.js 的 medallion | 同上；为区分样板自绘尖齿、冷色带与反向弧纹，造型不代表真实型号 |
| av8b | ext/newjets/specs.js、buildJet.js、contours.js 的 av8b 侧面组 | E1 自绘，ornament.js 的旋转徽纹 | 同上；自绘四组平行横纹，对侧镜像，仅由本地滑条改变面饰 |
| f117 | ext/newjets/contours.js 的 f117 上下沿与原有分隔 | E1 自绘，ornament.js 的 slit | 同上；让九格暗红线与 v0 可见隔片对齐，保留原开口 |
| mig21 | ext/newjets/specs.js、buildJet.js 的 mig21 外形，render/rotorPaint.ts 的静态底图 | E1 自绘，ornament.js 的直筒分支 | 同上；粗细双色边线、暗槽与旧铜色筒身保留原底图 |
| 公用纹理 | 无素材输入 | E1 自绘，enamel.js | 固定种子的笔触、斑点与粗糙度纹理，在内存生成，无外部贴图义务 |

新增内容由本次 E1 组为用户项目创作，无外部发布网址，未从其他游戏提取文件。按用户项目既有授权范围交付。未变更底稿许可证，也未为底稿或新增内容擅定新的开源许可证。

## 检索与排除记录

2026-12-26，先用 GitHub 仓库搜索，检索域为游戏画面与科幻装饰。以下查询各取前 8 项，接口均返回空列表。结论只限本次检索范围。

- [threejs "nozzle" game art](https://github.com/search?q=threejs+%22nozzle%22+game+art&type=repositories)
- ["sci-fi" "thruster" gltf game asset](https://github.com/search?q=%22sci-fi%22+%22thruster%22+gltf+game+asset&type=repositories)
- ["nozzle" "low poly" 3d game assets](https://github.com/search?q=%22nozzle%22+%22low+poly%22+3d+game+assets&type=repositories)
- [threejs procedural "exhaust" mesh shader](https://github.com/search?q=threejs+procedural+%22exhaust%22+mesh+shader&type=repositories)

外部检索补查了 site:github.com 的 "thruster" gltf "CC0" game effects、"nozzle" "three.js" "game" procedural sci-fi decorative mesh low-poly、"thrusters" "CC0" 3d spaceship models GLTF kit，以及 "sci-fi" "thruster" 3d model github CC0 game asset modular。以下为筛选过的候选线索，仅记录页面摘要所示信息，未下载、引用或改编模型，未对未采用项进行完整授权审计。

| 候选与作者或发布者 | 页面标明的许可与可能义务 | 取舍 |
|---|---|---|
| [Free-Game-Dev-Assets / TMHSDigital](https://github.com/TMHSDigital/Free-Game-Dev-Assets/blob/main/catalog/audio/kenney-sci-fi-sounds.md)，原条目署名 Kenney | 目录标作 CC0，未纳入，未产生附加义务 | 检索命中音效索引，无独立可用的装饰网格 |
| [Sci-Fi Shuttle / tevy](https://tevy.dev/models/scifi-shuttle) | 页面列 CC0 1.0，未纳入，未产生附加义务 | 整体飞船资产，与五个现有外形的近景缝隙与贴合要求不一致 |
| [Jump Jet Pack / 3D Assets](https://3dassets.dev/assets/mech-hangar-and-battle-frames-jump-jet-pack-9c427312) | 页面列 CC0 1.0，注明由 AI 工具生成，未纳入 | 整体背包，缺少五架所需的独立细分与局部笔触 |
| [Sci-Fi Thruster / Taylis](https://sketchfab.com/3d-models/sci-fi-thruster-269b3d3496754829993de1349be2401f) | 页面标注 NoAI，未确认允许本流程使用与修改 | 直接排除，未下载或用作生成输入 |

## 工具依赖

下列为项目或本地测试依赖，补丁不包含依赖二进制、依赖源码或外部模型。

| 作者或项目 | 版本和出处 | 原许可证与需保留事项 |
|---|---|---|
| three.js authors | [Three.js](https://github.com/mrdoob/three.js)，本次为 0.186.1 | MIT，随再分发的库保留版权与许可文本，v0 内既有 licenses/three.txt 保持不变 |
| Microsoft 与 TypeScript 贡献者 | [TypeScript](https://github.com/microsoft/TypeScript)，5.9.3 | Apache-2.0，若再分发库，保留适用的许可和通知，标记修改 |
| Microsoft 与 Playwright 贡献者 | [Playwright Python](https://github.com/microsoft/playwright-python)，1.62.0 | Apache-2.0，仅本地测试，无再分发 |
| Pillow contributors | [Pillow](https://github.com/python-pillow/Pillow)，13.0.0 | MIT-CMU，若再分发库需保留相应通知，仅用于像素验证 |
| Chromium authors 与 Sparticuz 打包项目 | [Chromium](https://www.chromium.org/) 和 [@sparticuz/chromium](https://github.com/Sparticuz/chromium)，143.0.7499.0 / 143.0.4 | Chromium 及各自第三方许可、打包项目许可分别适用，仅本地运行，未打包或发布 |
