# D2 来源与许可清单

检索与核对日期为 2026-12-26。先检索 GitHub 仓库，再确定采用或自建。下列空结果限于本次仓库搜索返回范围。没有采用游戏拆包、无许可模型、实地机场数据、在线地图或外部纹理。

## 实际采用的模型

来源为 Kayque Rotondo 与 Cláudia Dias Roxinol 的 [Kit Cidade Low Poly](https://github.com/kayquer/kit-cidade-lowpoly/tree/7936e2e069c0dee5804eff67b023a3f982af415d)。固定提交为 `7936e2e069c0dee5804eff67b023a3f982af415d`。已核对该提交的 [作者说明](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/README.md)、[CC0 1.0 原文](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/LICENSE) 和两个 GitHub 文件的 Git blob ID。制作输入为工作区已保存的同版平民建筑原件，未改动该资产包。

| 成品 | 原件、作者、授权 | 文件核验及改动 |
| --- | --- | --- |
| 晴湾仓库 `br/warehouse` | [galpao.glb](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/industrial/galpao.glb) · Kayque Rotondo、Cláudia Dias Roxinol · CC0-1.0 | 48,904 字节，748 三角形。Git blob `e9d65166f16afdea1f45c56999c8df44c9fcbcc0`。SHA-256 `38a310e4a67ce1819b3316430fa5afc5027bca4d870741480a98ccc653c72b26`。保留装卸道具，新增雨棚、立面压条、标牌和远档体块。 |
| 晴湾工坊 `br/service` | [oficina.glb](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/industrial/oficina.glb) · Kayque Rotondo、Cláudia Dias Roxinol · CC0-1.0 | 66,564 字节，1,164 三角形。Git blob `e72ea1ceb56b8d5b941217eb76d5ec3eec19a9fb`。SHA-256 `aafc543fcdd11e0957ee75689788349ce4bdd8fd8846e8604a19c7bde323d642`。保留屋顶牌、车间陈设，增设遮阳片、屋脊压条、匾额与远档外壳。 |

两者按原材质焊接重合顶点，以原坐标的万分之一为步长量化，存为 `brazil.js` 的位置和索引。近中档绕 Y 轴转半周、校正造型比例、重算法线和投影 UV、统一色板。远景按外包轮廓重建。原件哈希用于溯源，与转换后的数组不相同。

[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 允许商用、修改和再分发，无强制署名、同许可或公开源码条件。自愿保留 `licences/CC0-1.0.txt` 和 `licences/CITATION.cff`。不暗示原作者参与本项目或为项目背书。

## 自建项目与 GitHub 检索记录

自建作者为《和平之翼》D2 本次美术工作。原始文件在表内链接，供本项目直接使用和修改。本清单不替项目指定对外发行许可。下表各行均未引入第三方网格或纹理，故无新增第三方署名或 GPL 义务。

| 资产与代码 | GitHub 仓库检索词 | 自建原因 |
| --- | --- | --- |
| [赤榆、青岬、琥珀谷、晴湾机库](./architecture.js) | `airport hangar 3D`、`airport hangar gltf`、`airfield hangar blender`、`British airfield hangar glb`、`Japanese airport hangar 3d`、`Brazil civil hangar glb` | AEROVEX 未确认建筑授权。没有找到能覆盖四种虚构屋面、开门内景及统一比例的授权套件。 |
| [四座塔楼](./architecture.js) | `control tower 3D model`、`aviation tower model gltf`、`Moroccan airport control tower blender`、`airport 3D models` | 返回结果涉及不相干的工业模型或真实机场。采用自建阶梯楼、木格楼、拱窗楼与收分柱体。 |
| [赤榆、青岬、琥珀谷地勤工坊](./architecture.js) | `airport ground service 3D assets`、`ground crew workshop gltf`、`airport buildings 3d`、`kit-cidade-lowpoly` | CC0 工坊已用于晴湾，其余三款需与各自的檐廊、窗格和屋面呼应。 |
| [赤榆、青岬、琥珀谷仓库](./architecture.js) | `warehouse low poly 3d`、`warehouse glb CC0`、`kit-cidade-lowpoly` | 采用的 CC0 仓库适合晴湾。其余三款需要双装卸口及不同地方屋顶。 |
| [风向袋](./props.js) | `windsock 3D`、`windsock glb`、`windsock blender`、`3d windsock model CC0` | 未检得合适的授权静态布褶模型，按弧线和色带自行绘制。 |
| [边灯](./props.js) | `airport runway lights gltf`、`airport assets 3d CC0` | 未检得合适的独立灯罩和底座，采用自建装饰外壳。 |
| [虚构 P 4 标牌](./props.js) | `airfield sign 3d gltf`、`airport taxiway sign CC0` | 未检得合适的授权单件，使用原创点阵字和虚构编号。 |
| [行李车](./props.js) | `baggage cart 3d`、`airport ground service 3D assets` | 未检得合适的授权小车，车架与行李全部自建。 |
| [装饰伞](./props.js) | `parachute 3d model`、`low poly parachute`、`parachute gltf CC0` | 返回插件、整套游戏或不适合展台的模型。单独绘制两种外形，逐顶点插值。 |
| [展台](./gallery.js)、[表面与字体](./surfaces.js) | `airport diorama CC0`、`airport scenery 3d models` | 需要独立陈列、无具体场址的台座与统一材质。程序生成色点、砖缝、条纹和点阵字。界面使用系统字体，不附字体文件。 |

检索中排除的代表性候选如下，未收录这些仓库的代码、模型或贴图。

- [ChandrakumarVishanan86 / -AEROVEX](https://github.com/ChandrakumarVishanan86/-AEROVEX) 的说明只列出依赖许可，根目录 LICENSE 查询为 404，未能确认建筑的使用及修改授权。
- [RoqueDJ / GeoFS-OSM-Airport-Models](https://github.com/RoqueDJ/GeoFS-OSM-Airport-Models) 面向具体机场，未逐件确认贡献者许可，不采用。
- [benedithmulongo / airport-gate-models](https://github.com/benedithmulongo/airport-gate-models) 描述为登机口能耗模型，不适配本组题材，未采用。
- [ddbmaster / Parachute](https://github.com/ddbmaster/Parachute) 面向其他游戏的插件，无可确认独立适用的外观模型授权，不采用。

## 运行依赖

仅复用托管 175 已有的 [Three.js](https://github.com/mrdoob/three.js/tree/r186)，作者为 three.js authors，测试版 0.186.1。[MIT 许可](https://github.com/mrdoob/three.js/blob/r186/LICENSE) 要求在分发该软件副本或实质部分时保留版权及许可声明。附 `licences/Three-MIT.txt`。临时离线展台内也保留本机所用版本的许可。补丁不含依赖包。未引入 GPL、LGPL、AGPL、非商业或禁止修改的第三方材料。
