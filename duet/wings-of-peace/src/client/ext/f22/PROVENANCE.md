# F22 · 查重、检索与许可

## 起点和边界

唯一项目基线为用户指定的 Wings-of-Peace-Merged-Source.zip，v0。已读取本机同一 Library 身份、同一版本、同一摘要的现有只读副本。没有展开或运行整站。

- Library 身份 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 委托指定文件 ID `file_00000000a7c09211ba12b1843fbc60a1`
- 核验 21,972,211 字节，974 个文件，44 个目录。SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。
- 唯一新增路径为 `src/client/ext/f22/`，基线中不存在该目录。不改动共享代码或 A、E 组。项目内只读核查舰艇美术名录、外观分派与几何、依赖名称和许可。

## 查重

查 ZIP 文件名、别名、舰艇 ID 与外观分派。ZIP 未列出独立 glTF、GLB、FBX、OBJ 模型文件，舰形以程序化绘制为主。核对范围包括 `src/shared/` 内 vehicles、fleet、skins、hull、floatingScenery 的外观线索，`src/client/render/` 内 models、models_naval、models_modern、models_bb、models_bb_ships、register、meridian、marinePack、boatyard、shipLod、shipFinish、practiceCarrierArt、workboats、metroFerryRoom、standins、skins、studioSea，以及潜水展示名录和照片文件名。

| 目标 | 代表性查重词，包含简繁写法、分隔符变化 | 排除近似项与决定 |
| --- | --- | --- |
| 朱姆沃尔特 | Zumwalt、zumw、朱姆、祖姆、朱穆、朱瓦、DDG-1000/1001/1002、Monsoor、Lyndon | 现有 burke、type055、type45、atago 等均有各自外观。无对应的逆斜舰艏与连续折面船楼组合。新建 zumwalt。 |
| 美国级 | America、America-class、美国级、美利坚、美洲级、LHA-6/7/8/9、Tripoli、Bougainville | American 一般用词不指向该型号。practiceCarrierArt 自述为原创场景船体，通用练习甲板的变体没有这个身份或对应外观。新建 america。 |
| 独立级 | Independence、独立级、独立号、LCS-2/4/6/8/10/12、Coronado、trimaran、三体 | 按现代舰组理解为三体款。未见对应的独立双侧船体与宽艉几何。新建 independence。 |

核对的原舰型含 10 个战列舰 ID（iowa、yamato、bismarck、richelieu、kgv、sodak、vanguard、littorio、montana、h39）和 9 个现代舰型（burke、type055、type45、kirov、atago、fremm、sh_tico、sh_sejong、sh_sachsen）。另核对了 sh_sundog、sh_petrel、sh_solace、sh_vesper、sh_auriga、sh_headland 的模板关系，以及 sh_ternlight、sh_lanternreef、sh_borealis 三项工作船。E10–E12 交付摘要覆盖既有现代舰、战列舰、工作船和新商船与港区支援船。E13–E14 为地面车辆。未改动或重做这些候选。此判断限于指定基线与所见交付摘要。

## GitHub 优先检索

在制作前用 GitHub 仓库和文件搜索并以 site:github.com 补查。仅检查项目描述、展示索引及许可证线索，未获取第三方舰体网格或游戏包。以下均为检索当次可见结果，无关于其他来源的排他性结论。

| 项目 | 代表性查询 | 判定 |
| --- | --- | --- |
| Zumwalt | `Zumwalt 3D model`、`"Zumwalt" "low poly"`、`Zumwalt.glb`、`Zumwalt.obj`、`Zumwalt.gltf` | 查到下列游戏扩展相关条目，未确认可独立复用的模型授权，未采用。 |
| America | `"America class" 3D ship`、`"America-class" "3D model"`、`USS America.glb`、`LHA-6.glb`、`LHA6.obj` | 未找到同时具有型号匹配、作者、可修改许可和可追溯原始模型的候选。 |
| Independence | `"Independence class" trimaran 3D`、`"Independence-class" "ship model"`、`USS Independence.glb`、`LCS-2.glb`、`LCS2.obj` | 同名或相似词条未指向具备独立使用和修改许可的对应模型。 |

- [AshViper/AshVehicle-site 展示索引](https://github.com/AshViper/AshVehicle-site/blob/d1ccf5a2b44618fdb915d0f3d5524ce942d8016f/src/components/VehicleGallery.svelte) 对应提交 `d1ccf5a2b44618fdb915d0f3d5524ce942d8016f`。[项目说明](https://github.com/AshViper/AshVehicle-site/blob/d1ccf5a2b44618fdb915d0f3d5524ce942d8016f/README.md) 署 AshVehicle Team，列出多名建模人员，未见该单品的作者对应关系。项目说明标 GPL-3.0，根目录 LICENSE 与 public/models/LICENSE 在该提交的读取均返回 404。该游戏模组展示项未通过本次独立资产许可和来源核验。未纳入包内，无该项引入的附加义务。
- [af267/GeoFS-Extra-Vehicles 条目](https://github.com/af267/GeoFS-Extra-Vehicles/blob/18c8ca2e89642c07074550d296a8562e8c05d799/vehicles.json) 对应提交 `18c8ca2e89642c07074550d296a8562e8c05d799`。索引标示 MirageModels，引用外部路径。未核实独立模型许可和原始模型提交。未取用，无该项引入的附加义务。

## 随包内容和义务

| 美术项 | 作者与来源 | 许可证 / 固定版本 / 附加义务 |
| --- | --- | --- |
| zumwalt | F22 本次原创表面与配色 | 无第三方模型、无上游 URL 或提交，无外部模型署名义务 |
| america | F22 本次原创表面与配色 | 同上 |
| independence | F22 本次原创表面与配色 | 同上 |
| 海面、图形标志、窗纹、舷号、页面 | F22 本次自制，字形使用绘制笔画或浏览器系统字体 | 未嵌入第三方图片、字体、声音或模型 |

新作交付本项目使用和修改，未另行指定公开发行许可证。01、02、03 是本组作品编号。外形按视觉识别设计，尺寸为展示单位，没有工程尺度或内部系统。

唯一渲染库沿用基线依赖 [Three.js 0.186.1](https://github.com/mrdoob/three.js/blob/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8/package.json)，作者为 three.js authors，MIT。版本按 v0 的 package-lock.json 核对，npm gitHead 为 `9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8`。本补丁不打包此依赖。分发该库或实质部分时保留版权与许可文本。源码包的 THREE-LICENSE.txt 来自基线 licenses/three.txt。
