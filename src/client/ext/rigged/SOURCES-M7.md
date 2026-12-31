# M7 美术来源

## 沿用的外观

输入为共用目录 3-最新源码 下的 Wings-of-Peace-V175M9-Source.zip。开工时看到完整 Source.zip 和 Web-Source.zip，未见 V175M9 的四个分卷。按本次指定版本使用完整 Source.zip。散列、八个输入文件的原包相对路径见 input.json。源包中同目录的 SOURCES.md 和版权标记是溯源依据。

| 范围 | 权属、许可与版本 |
| --- | --- |
| 四机原有网格与内嵌 JPEG | 用户提供的《和平之翼》A8，原包记作 OpenAI Codex 为项目制作。只在用户项目内派生为候选，沿用项目权属。 |
| P-51D 的初始美术和 A8 所用几何工具 | Kenton Wang / Muster project，Copyright (c) 2026 Kenton Wang，MIT。[模型条目](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/usa/p51d.asset.ts)及[授权原文](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/LICENSE)，固定提交 7d2fa86ebc3b999eaf085831cdcd5dccefea63d4，已核对并附 licenses/Muster-MIT.txt。 |
| 原包生成工具与本次离屏渲染 | three.js authors，MIT，r180，[提交 0af9729d0c143a86a1d725d6e2c3ad83301f3f34](https://github.com/mrdoob/three.js/commit/0af9729d0c143a86a1d725d6e2c3ad83301f3f34)，附 licenses/Three-MIT.txt。 |
| 新增美术 | M7 / OpenAI Codex 为《和平之翼》制作。沿现有表面分离翼面和玻璃，补切口、舱框、外壳、起落架与折翼等美术件。沿用输入贴图，自制顶点色及表面材质。原项目与新增部分的对外授权由项目所有者决定。 |

检验工具 [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator) 2.0.0-dev.3.10 和渲染工具仅在本地运行。未打包依赖或第三方软件。

## GitHub 实查

首轮 GitHub 仓库检索按顺序列出。数字是本轮工具显示的结果条数，受检索范围和每次 6 项上限影响。

- ["P-51D" model](https://github.com/search?type=repositories&q=%22P-51D%22%20model)　2 项
- ["F4U" Corsair 3d](https://github.com/search?type=repositories&q=%22F4U%22%20Corsair%203d)　0 项
- ["F6F" Hellcat model](https://github.com/search?type=repositories&q=%22F6F%22%20Hellcat%20model)　0 项
- ["TBM" Avenger 3D](https://github.com/search?type=repositories&q=%22TBM%22%20Avenger%203D)　0 项
- ["Mustang" landing gear gltf](https://github.com/search?type=repositories&q=%22Mustang%22%20landing%20gear%20gltf)　0 项
- ["Corsair" folding wing blender](https://github.com/search?type=repositories&q=%22Corsair%22%20folding%20wing%20blender)　0 项
- ["Hellcat" canopy mesh](https://github.com/search?type=repositories&q=%22Hellcat%22%20canopy%20mesh)　0 项
- ["TBF" Avenger aircraft](https://github.com/search?type=repositories&q=%22TBF%22%20Avenger%20aircraft)　0 项
- ["Packard Merlin" cowling mesh](https://github.com/search?type=repositories&q=%22Packard%20Merlin%22%20cowling%20mesh)　0 项
- ["R-2800" cowling blender](https://github.com/search?type=repositories&q=%22R-2800%22%20cowling%20blender)　0 项
- ["R-2600" aircraft gltf](https://github.com/search?type=repositories&q=%22R-2600%22%20aircraft%20gltf)　0 项
- [WWII aircraft low-poly models](https://github.com/search?type=repositories&q=WWII%20aircraft%20low-poly%20models)　0 项

第二轮扩展为 P-51D model、F4U Corsair、F6F Hellcat、TBM Avenger、ww2 aircraft 3D 和 ww2 muster。另外在 Kenton-GMI/muster-ww2 默认分支中查了 P51D、F4U、F6F、TBM、Avenger、landing gear。P-51D 有明示许可的美术基础，沿用项目已转换的版本。上游停放姿态和原项目独立节点的需求不同，本轮新增活动外观用原创几何。另三种未确认有满足本次要求的独立可用美术件。

| 仓库 | 分支查询结果 | 历史记录与选取 |
| --- | --- | --- |
| [Kenton-GMI/muster-ww2](https://github.com/Kenton-GMI/muster-ww2) | main | [旧提交](https://github.com/Kenton-GMI/muster-ww2/commit/1b15f66f3063d05709fc814703746d9aa576e3da)，沿用项目 MIT 来源 |
| [Zaretto/p51d](https://github.com/Zaretto/p51d) | master | [旧提交](https://github.com/Zaretto/p51d/commit/c1d5771bbcb1abd9303c5390d3ab37be1200a815)，模拟器项目，排除 |
| [Sig-Nal/F4U](https://github.com/Sig-Nal/F4U) | master | [旧提交](https://github.com/Sig-Nal/F4U/commit/b6f294052cb90cb0a8b28fb8b4706bb856acecf0)，模拟器项目，排除 |
| [FGMEMBERS/F6F-Hellcat](https://github.com/FGMEMBERS/F6F-Hellcat) | fgaddon、fguk、master | [旧提交](https://github.com/FGMEMBERS/F6F-Hellcat/commit/2ec22c95e170ff3cae7f33249a2cf3ee64d5ccf4)，两个旧分支的 COPYING 均为 GPL v2，排除 |
| [FGMEMBERS/TBM-Avenger](https://github.com/FGMEMBERS/TBM-Avenger) | fgaddon、fguk、master | [旧提交](https://github.com/FGMEMBERS/TBM-Avenger/commit/45f768e80c81451144fc019878cb4ccf61d3e4e4)，两个旧分支的 COPYING 均为 GPL v2，排除 |

[F6F 的 fgaddon](https://github.com/FGMEMBERS/F6F-Hellcat/blob/fgaddon/COPYING)、[fguk](https://github.com/FGMEMBERS/F6F-Hellcat/blob/fguk/COPYING) 与 [TBM 的 fgaddon](https://github.com/FGMEMBERS/TBM-Avenger/blob/fgaddon/COPYING)、[fguk](https://github.com/FGMEMBERS/TBM-Avenger/blob/fguk/COPYING) 只核查许可和历史。universam1/p51-mustang-cad 属于 CAD 候选，未采用。检索没有从其他游戏提取资产。候选包没有引入 GPL 或无许可的外来网格、材质和贴图。

## 外观照片索引

- P-51D　[National Museum of the U.S. Air Force](https://www.nationalmuseum.af.mil/Upcoming/Photos/igphoto/2002101382/)
- F4U-1D　[Naval History and Heritage Command · 80-G-305232](https://www.history.navy.mil/our-collections/photography/numerical-list-of-images/nhhc-series/nh-series/80-G-305000/80-G-305232.html)
- F6F-5　[Naval History and Heritage Command · 80-G-349414](https://www.history.navy.mil/content/history/museums/nmusn/explore/photography/aircraft-us/aircraft-usn-f/f6f-hellcat/80-g-349414.html)
- TBM-3　[National Naval Aviation Museum · 邻近型 TBM-3E，参照外轮廓](https://navalaviationmuseum.org/aircraft_exhibits/tbm-3e-avenger/)

仅提供链接。图片包里并排的是本项目模型的实际渲染，未嵌入外站照片。
