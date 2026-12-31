# M15 美术来源与授权

## 采用的 GitHub 素材

[Zuujis free game assets · Aircraft](https://github.com/zuujis-cc0/free-game-assets-aircraft) 署名为 Codex 为 Zuujis 创作。上游授权为 CC0 1.0 Universal，允许商用、修改和再分发。原始署名见包内 CREDITS.md，许可全文见 CC0-1.0.txt。两份文件都按上游内容保留。

- 取用版本为 [89c8edd14966e587d7dc1fbec628eabcf2a43092](https://github.com/zuujis-cc0/free-game-assets-aircraft/commit/89c8edd14966e587d7dc1fbec628eabcf2a43092)。已核对 [CREDITS.md](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/89c8edd14966e587d7dc1fbec628eabcf2a43092/CREDITS.md) 与 [LICENSE.txt](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/89c8edd14966e587d7dc1fbec628eabcf2a43092/LICENSE.txt)。
- [Su-27 GLB](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/89c8edd14966e587d7dc1fbec628eabcf2a43092/models/su27/su27.glb) 的 Git blob 为 `9b947243508cace159683e1687a5e5a365c038b7`。
- [MiG-29 GLB](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/89c8edd14966e587d7dc1fbec628eabcf2a43092/models/mig29/mig29.glb) 的 Git blob 为 `3572999e9fac97e4021ee727085a91ae4644e3fd`。

两个 GLB 都将机身与轮组分别命名为 `airframe` 和 `gear`。轮组把部件合并在同一网格里，不能直接匹配游戏要求的独立节点。M15 从 `gear` 深色轮胎图元读取前轮与主轮轮廓，按轮心归一化，保存在 art-input.json 的 cc0Profile 字段。米格-29 采用其对应轮廓，另外四型用苏-27 的轮廓作为共用起点。远景保留简化截面，近景细化胎肩、胎侧、胎面与轮缘。GLB 均为重新构建的独立部件。

检索中没有找到苏-35、歼-20、歼-10C 可直接采用并匹配 V175M9 节点的授权轮组。五型的轮毂、支柱剪影、挡板、舱门轮廓、内外表面与配色由本任务绘制。尺寸和位置取自游戏美术空间或画面估计。没有引入其他游戏资产、第三方贴图或 GPL 文件。

## 历史核对与未选候选

- Zuujis 仓库的分支检索返回 main。检查了四条提交记录、[最初的模型提交 cddc2d7](https://github.com/zuujis-cc0/free-game-assets-aircraft/commit/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f) 的 24 件模型清单及当时的署名文件，已包含本次采用的两个文件。
- [amvlab / aircraft-models](https://github.com/amvlab/aircraft-models/commit/6a837531dbd6036b4d95480c153ca5282209f963) 返回 main，现行许可为 [CC BY 4.0](https://github.com/amvlab/aircraft-models/blob/91d835e8e851b2317fe79af291c9fed6153fd525/LICENSE)。检查旧提交的文件清单，机型为民航客机、无人机和电动垂直起降机，未取用。
- [pietrik123 / fighter-jet](https://github.com/pietrik123/fighter-jet/commit/4ab134e0ce3f9d60bbdec7b721ef1f3ffb5a8fc3) 返回 master 和 [try-lfs](https://github.com/pietrik123/fighter-jet/tree/try-lfs)。检查过初始提交、[早期 LFS 提交](https://github.com/pietrik123/fighter-jet/commit/1ebdd2f6a209a08fc138bb6d830da6e65fb502b7) 和旧分支的许可路径。初始模型为其他机型，未确认商用修改授权，排除。
- [Ysurac / FlightAirMap-3dmodels](https://github.com/Ysurac/FlightAirMap-3dmodels/tree/0906d9ba1bdd906ce45807e45ed706c09912db19) 的说明列出多个来源，未确认对应模型的独立授权，排除。
- [Álvaro C. Chulvi / OfflinedSea3DModels](https://github.com/Aruvaro-Chulvi/OfflinedSea3DModels/tree/0e714567e3a12898b69071684b61ed625333857f) 以水下场景为主，排除。

## GitHub 检索记录

表中数量是各组 GitHub 仓库搜索本次返回的条目数，单组上限 8 个。先检索，再按文件、许可、分支与历史提交筛选。

| 关键词 | 返回条目 |
|---|---:|
| `"Su-27" "3D model"` | 0 |
| `"Su-35" "3D model"` | 0 |
| `"MiG-29" "3D model"` | 0 |
| `"J-20" "3D model"` | 1 |
| `"J-10C" "3D model"` | 0 |
| `"aircraft wheel" blender` | 0 |
| `"landing gear" low poly model` | 0 |
| `"fighter jet" gltf` | 0 |
| `"airplane" "landing gear" blender` | 0 |
| `"aircraft" "models" CC0` | 2 |
| `su27 blender` | 0 |
| `su35 blender` | 0 |
| `mig29 blender` | 0 |
| `J20 blender aircraft` | 0 |
| `J10C model blender` | 0 |
| `aircraft glb models` | 8 |
| `Sukhoi 3d model` | 2 |
| `fighter jet blender` | 5 |
| `MiG29 3D` | 0 |
| `Chengdu glb` | 1 |

## 外形参考

以下照片仅供核对轮组外观、单轮与双轮排布、颜色和外轮廓。只保留页面链接。

- [苏-27 外观照片](https://commons.wikimedia.org/wiki/File%3ASukhoi_Su-27_2008_G1.jpg)
- [苏-35S 外观照片](https://commons.wikimedia.org/wiki/File%3ASukhoi_Su-35S_%E2%80%98RF-95849_-_07_red%E2%80%99_%2837270673536%29.jpg)
- [米格-29 外观照片](https://commons.wikimedia.org/wiki/File%3AMikoyan-Gurevich_MiG-29B_%289-12B%29_taxiing.jpg)
- [歼-20 外观照片](https://www.trenasia.com/kini-bisa-diperkirakan-berapa-jet-tempur-siluman-j-20-china-yang-sudah-dibangun)
- [歼-10C 外观照片](https://www.bloomberg.com/news/articles/2025-10-06/chinese-arms-did-exceptionally-against-india-pakistan-says)
