# M14 素材与许可

## 实际采用的网格

[Zuujis 的 CC0 飞机素材库](https://github.com/zuujis-cc0/free-game-assets-aircraft)。原署名为 “Created by Codex for Zuujis”。[原始署名](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f/CREDITS.md) 和 [CC0 1.0 Universal 原文](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f/LICENSE) 已随包分别放在 CREDITS.md、LICENSE.txt。库内明确允许个人和商用，CC0 范围内可修改。素材来自单独公开的模型包，没有拆取其他游戏资源。

[含四个模型的初始提交](https://github.com/zuujis-cc0/free-game-assets-aircraft/commit/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f) 为 `cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f`。检查时仅见 main 分支，另三次提交按时间顺序为 6feb05c6、6c5e4702、89c8edd1，仅调整仓库说明和社区文件。完整提交号、改动清单和可见分支见 search.json。未发现额外旧分支。

| 文件 | 采用部分 | Git blob |
|---|---|---|
| [models/f15/f15.glb](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f/models/f15/f15.glb) | gear 的第二个图元，三条胎面 | e165abd62ac30a55950c3cc315cc585eeaeda843 |
| [models/f16/F16.glb](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f/models/f16/F16.glb) | gear 的第二个图元，三条胎面 | ece2783016a8ddb12e30fe06e3ab0c4ed199228e |
| [models/f22/f22.glb](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f/models/f22/f22.glb) | gear 的第二个图元，三条胎面 | beb32790057a7793d06b98ba62e187fba53650ab |
| [models/f35/f35.glb](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f/models/f35/f35.glb) | gear 的第二个图元，三条胎面 | dfdfdc65c4905233a45e138f205c60ca24982c9f |

四个文件均把轮子与支柱合为一个 gear 节点，无独立舱门。tyres1.json、tyres2.json 是胎面坐标去重、保留六位小数并重排索引后的最小摘录。远景沿用三块胎面网格，按游戏轮心和轮廓分别调整。近景从相同网格取得胎肩过渡比例，重新生成胎侧、胎面细槽及轮毂。M14 新绘的支柱轮廓、舱门、内饰和展示节点在 make.py 中，未使用整机网格。近景细节、摆角均为本游戏的美术估计。

## 检索记录

用 GitHub 仓库检索进行了下面 20 组查询。search.json 记录各次返回的仓库名和抽查的六个仓库。phalla-doll、efealtiparmakoglu 等候选的根目录未检出可核实的 LICENSE 或未提供可用部件。OfflinedSea3DModels 为海底沉船题材，未采用。工程设计、来源不明和其他游戏中的模型均已排除。

1. `"F-22" "landing gear" blender`
2. `"F-35A" "landing gear" model`
3. `"F-15" landing gear gltf`
4. `"F-16" landing gear blender`
5. `"aircraft wheels" 3D asset`
6. `"landing gear" low poly`
7. `"F-22" 3D model`
8. `"F-35" blender`
9. `"F-15" 3D model`
10. `"F-16" blender`
11. `aircraft gltf CC0`
12. `fighter jet glb assets`
13. `F-35A glb`
14. `F-15 eagle blender`
15. `F15 gltf`
16. `F35 gltf`
17. `F-16 3d model`
18. `"landing gear" "3D model"`
19. `"landing gear" glb`
20. `aircraft 3D models CC-BY`

## 版本依据

美术位置来自项目给定的 V175M9 本地完整源包。只调用该版客户端的 buildJet，在原机身上读取 near 中 gleg、wellLeaf 或 gdoor 的位置，并用其轮胎可见包围盒下缘、画面半径和 airGearDetail 中的造型偏移确定轮心。game.json 保存了重建所需的游戏坐标。对应入口有 src/client/render/models_air.ts、serviceBays.ts、airGearDetail.ts 与 src/client/flightRoster.ts。游戏资产权属沿用原项目，CC0 仅对应上表所列素材。
