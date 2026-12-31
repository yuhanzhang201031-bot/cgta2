# F21 · 查重与来源

## 基线与比对顺序

唯一基线为用户指定的 Wings-of-Peace-Merged-Source.zip v0。复用了工作区内带有匹配 Library ID 和版本元数据的只读副本。核验大小 21,972,211 字节、974 文件、44 目录，SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。

- Library ID `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 用户给出的文件 ID `file_00000000a7c09211ba12b1843fbc60a1`

先查 ZIP 文件名、外观 ID、展示名称、别名及几何分派，再看既有 E 组的交付名录。只在压缩包中检索，不展开或执行原游戏。未见独立 GLB、glTF、OBJ、FBX 或 Blender 网格文件。程序生成的舰体按外观分派及几何分支核对。

| 型号 | 核对的变体和别名举例 | v0 与既有候选 |
| --- | --- | --- |
| 052D | 052-D、052DL、052丁、Luyang III、旅洋、昆明、Kunming | 未找到完整对应。type055 为另一外观，未借用其网格。 |
| 054A | 054-A、054甲、Jiangkai II、江凯、舟山、徐州、Zhoushan、Xuzhou | 未找到完整对应。fremm、sh_sachsen 和原创护卫舰未复用。 |
| 075 | Type 075、Yushen、玉申、LHD、海南、广西、安徽及其拼音 | 未找到完整对应。单独的数值 75 排除，训练甲板与工作船外观排除。 |

核对的 28 个主舰船 ID 如下。

- iowa、yamato、burke、type055、type45、bismarck、richelieu、kgv、sodak、vanguard、littorio、montana、h39、kirov、atago、fremm。
- sh_sundog、sh_petrel、sh_solace、sh_vesper、sh_tico、sh_sejong、sh_sachsen、sh_auriga、sh_headland、sh_ternlight、sh_lanternreef、sh_borealis。

检查的 34 份文件按目录列出，省略默认的 .ts 后缀。混合文件只比对外观标识与名称。

- src/shared/ 下的 fleet、skins、vehicles。
- src/client/ 下的 heavyCatalog、heritageCatalog、deck/catalog、dive/fleet。
- src/client/render/ 下的 models、models_bb、models_bb_ships、models_modern、models_naval、meridian、skins、shipFinish、shipLod、standins、practiceCarrierArt、marinePack、boatyard、workboats、register、sternMarginFinish、sternRollerFinish、kit、studySheet。
- src/client/lang/ 下的 data_zh、data_ja、zh、en、ja。
- dev/ 下的 shipsheet、shipinspect 及 licenses/OPEN-SOURCE-MODELS.json。

此外核对了 E10 至 E14 已交图包的项目标识与 E12 图册索引。E10 包括 burke、type055、type45、atago、kirov、fremm、sh_tico、sh_sejong、sh_sachsen。E11 是既有战列舰。E12 涵盖工作船及 Saffron、Juniper。E13、E14 为陆地车辆。未读取或引入这些交付的几何源码。未改写任何 A、E 组资产。

## GitHub 许可筛选

在自制前以 GitHub 仓库与文件搜索及限定 github.com 的网页搜索交叉查找。仓库词包括 `052D 3D ship model`、`054A 3D frigate model`、`Type 075 Yushen 3D model`、`Luyang III 3D model`、`Jiangkai II ship 3D` 和 `075 两栖 模型`。文件及补查关键词包括 `052d.glb`、`054a.glb`、`type075.glb`、`type_075.glb`、`052d.obj ship`、`054a.obj frigate`、`075.glb Yushen`、各型中文名称与 glb、obj、Blender、开源、许可。未找到来源清楚、允许修改且可独立取得的无武器外壳。配置引用、模组清单与模拟数据库均不作为模型来源。

查到的三项相关资产共用以下固定记录，仅用于判定可否采用，未下载模型或生成器。

- [作者与许可清单](https://github.com/lizilong1993/shenji_agent/blob/2315ee3d91ed88e74f59c3baf8471f807a1b2ab2/situation3d/web/assets/models/CREDITS.md)
- [许可元数据](https://github.com/lizilong1993/shenji_agent/blob/2315ee3d91ed88e74f59c3baf8471f807a1b2ab2/situation3d/web/assets/models/licenses.json)
- 固定提交 `2315ee3d91ed88e74f59c3baf8471f807a1b2ab2`，仓库 lizilong1993/shenji_agent。

| 候选 | 清单署名 | 许可与附加义务 | 处置 |
| --- | --- | --- | --- |
| type_052d.glb | 该仓库项目自建，未列个人 | 项目内部，未见明确外部使用修改许可 | 排除 |
| type_054a.glb | MirzaArrafiERV_45 | 标为 CC Attribution，通常需署名、链接许可、标明改动。此清单未标明许可版本且原始 source_url 为空 | 无法由该提交核实原作链、非拆包来源和独立空壳，排除 |
| type_075.glb | 该仓库项目自建，未列个人 | 项目内部，未见明确外部使用修改许可 | 排除 |

## 实际交付的美术与依赖

| 对象 | 创作或来源 | 许可、提交、附加义务 |
| --- | --- | --- |
| f21_052d | 本次 F21 原创折面外壳、材质和两档细节 | 无第三方模型，外部 URL、提交及额外署名不适用 |
| f21_054a | 本次 F21 原创低舷外壳、材质和两档细节 | 无第三方模型，外部 URL、提交及额外署名不适用 |
| f21_075 | 本次 F21 原创通长甲板外壳、材质和两档细节 | 无第三方模型，外部 URL、提交及额外署名不适用 |

海面、标识和展示界面均为本次自制。没有第三方纹理、网格、游戏拆包或模型生成器。本包不替项目指定新的总许可证。

预览外部依赖为基线已声明的 Three.js。实测安装版本 0.186.1，npm 元数据 gitHead 为 [9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8)。作者为 three.js authors，MIT 许可。包中未分发库文件。若随产品分发该库或其重要部分，应保留以下版权及许可声明。

```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
