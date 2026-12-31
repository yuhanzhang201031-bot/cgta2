# F25 · 查重、素材与许可记录

## 输入边界

唯一基线为 `Wings-of-Peace-Merged-Source.zip` 的第 0 版。

- Library ID `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 委派给出的文件 ID `file_00000000a7c09211ba12b1843fbc60a1`
- 核实本机已有只读副本的 Library ID、版本属性、21,972,211 字节、974 文件、44 目录。计算得到 SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。
- 直接从 ZIP 读取路径及必要美术线索，未展开或执行源包，未加载任何游戏入口。未读取其他组的新增候选作为素材。

## 先核对已有外观

在全部路径及下列 29 个美术索引、几何线索和相关名录中，按大小写折叠和去除空白、下划线、连字符的方式搜索 ID、名称、别名。另查潜艇、潜水艇、潜水器、潜航器、深潜器、submarine、submersible、oh_ 等词，核对实际的外观构造分支。只使用命中所需的美术信息，不提取游戏性能内容。原包没有独立的 GLB、glTF、OBJ、FBX 或 Blend 文件。

| 源包 ID | 显示名与别名 | 可见外形线索 | 决定 |
|---|---|---|---|
| oh_orbit · OR–01 | 浮光号 / Glimmer | 圆首陶瓷舱，赭色框架 | 保留，跳过 |
| oh_ray · MR–08 | 飞鳐号 / Manta / マンタ号 | 宽大掠翼与深色罩面 | 保留，跳过 |
| oh_arch · AT–12 | 白鲸号 / Beluga / シロイルカ号 | 高架、双浮体、双层舱 | 保留，跳过 |
| sh_sundog | Sundog | 已有水面船只名录项 | 放弃同名备选，另取名霞湾 |

前三项的名录见 `src/client/dive/fleet.ts` 第 4、7、10 行，外观描述及分支见 `src/client/dive/craft.ts` 第 96、144、178 行附近。另有一处英文 submarine 复合词出现在其他船只的描述中，未指向独立外观。

| 新 ID | 核查过的名称及别名 | v0 完整对应外观 |
|---|---|---|
| f25-cn-qinglan | 青岚 / Qinglan / 青嵐 | 未检出 |
| f25-cn-danxia | 丹霞 / Danxia / 丹霞号 | 未检出 |
| f25-us-cascadia | 卡斯卡迪亚 / Cascadia / 卡斯卡迪亞 | 未检出 |
| f25-us-emberbay | 霞湾 / Emberbay / Ember Bay | 未检出 |
| f25-ru-ladoga | 拉多加 / Ladoga / Ладога | 未检出 |
| f25-ru-severina | 塞维里娜 / Severina / Северина | 未检出 |

本批次未指定现实型号，六款均采用虚构展品名。没有把原有模型换色或改名加入交付。查重仅覆盖指定 v0 与在任务中明示需避开的内容，未宣称覆盖以后可能并行产生的未合并文件。

<details><summary>静态筛查的 29 个路径</summary>

- `src/shared/naval.ts`
- `src/shared/fleet.ts`
- `src/shared/skins.ts`
- `src/client/heavyCatalog.ts`
- `src/client/heritageCatalog.ts`
- `src/client/deck/catalog.ts`
- `src/client/render/models_bb.ts`
- `src/client/render/shipFinish.ts`
- `src/client/render/models_air.ts`
- `src/client/render/ortho.ts`
- `src/client/render/models.ts`
- `src/client/render/boatyard.ts`
- `src/client/render/models_tank.ts`
- `src/client/render/shipLod.ts`
- `src/client/render/photos.ts`
- `src/client/render/models_modern.ts`
- `src/client/render/studioSea.ts`
- `src/client/render/skins.ts`
- `src/client/render/register.ts`
- `src/client/render/models_bb_ships.ts`
- `src/client/render/models_ground.ts`
- `src/client/render/models_naval.ts`
- `src/client/render/standins.ts`
- `src/client/render/workboats.ts`
- `src/client/render/marinePack.ts`
- `src/client/dive/fleet.ts`
- `src/client/dive/scene.ts`
- `src/client/dive/craft.ts`
- `licenses/OPEN-SOURCE-MODELS.json`

</details>

## GitHub 素材筛选

在制作模型前，用 GitHub 仓库检索与网页限定域名查询筛选外观模型。以下记录查询时看到的候选快照。列出的是项目维护账户。没有将账户名当作已确认的独立模型作者。仅复核项目介绍、许可及公开目录，未导入第三方网格、运行第三方项目或提取打包资源。

- `"submarine" "low poly" model`
- `"submarine" "gltf" assets`
- `"stylized submarine"`
- `"submarine" "3d model" CC0`
- `"submersible" "low poly"`
- `submarine 3d art`
- `cartoon submarine`
- `low-poly submarine`
- `submarine model blender`
- `site:github.com "submarine.glb" "CC0" stylized submarine 3D art assets`
- `site:github.com low-poly "submarine" 3d illustration creative commons toy model .obj .glb open source artwork`
- `site:github.com fictional sci-fi submarine 3D assets cartoon model gltf CC-BY license`

### Aruvaro-Chulvi/OfflinedSea3DModels

- 维护账户为 Aruvaro-Chulvi。[固定提交](https://github.com/Aruvaro-Chulvi/OfflinedSea3DModels/tree/0e714567e3a12898b69071684b61ed625333857f) · [核对文件](https://github.com/Aruvaro-Chulvi/OfflinedSea3DModels/blob/0e714567e3a12898b69071684b61ed625333857f/README.md)
- 提交号 `0e714567e3a12898b69071684b61ed625333857f`
- 模型一般以 CC BY 4.0 发布，作者可另选 CC0。README 另将目录元数据与代码分别标为 CC0 和 MIT。
- CC BY 素材须保留署名、来源、许可链接及改动说明。若有 CC0，仍须逐件确认。项目围绕实际遗存与实物复原，不符合本组虚构外壳范围。

### HristoTraykov18/oceanos-submarines

- 维护账户为 HristoTraykov18。[固定提交](https://github.com/HristoTraykov18/oceanos-submarines/tree/9d052d2a985fb020be6bc1c8c4c20f44dbde9b71) · [核对文件](https://github.com/HristoTraykov18/oceanos-submarines/blob/9d052d2a985fb020be6bc1c8c4c20f44dbde9b71/README.md)
- 提交号 `9d052d2a985fb020be6bc1c8c4c20f44dbde9b71`
- 未确认独立模型作者与许可，根目录 LICENSE 查询未命中。
- README 指向桌游配套应用，无法证明可改编和再分发独立艺术模型。

### Sharkbyteprojects/Low-Poly-Submarine-3D-Viewer-

- 维护账户为 Sharkbyteprojects。[固定提交](https://github.com/Sharkbyteprojects/Low-Poly-Submarine-3D-Viewer-/tree/e00c64782d0228e8300406752030150dcc9a742e) · [核对文件](https://github.com/Sharkbyteprojects/Low-Poly-Submarine-3D-Viewer-/blob/e00c64782d0228e8300406752030150dcc9a742e/LICENSE)
- 提交号 `e00c64782d0228e8300406752030150dcc9a742e`
- 仓库软件为 MIT，版权标示为 2020 Sharkbyteprojects。
- 复用软件须保留版权与许可声明。公开顶层为 Build、TemplateData、入口与许可，未见独立可编辑原模型，不解包构建产物。

### k-finken/drift

- 维护账户为 k-finken。[固定提交](https://github.com/k-finken/drift/tree/29be335b36d943047761a853fdbe4aaf4a02d1f1) · [核对文件](https://github.com/k-finken/drift/blob/29be335b36d943047761a853fdbe4aaf4a02d1f1/README.md)
- 提交号 `29be335b36d943047761a853fdbe4aaf4a02d1f1`
- README 提到浅色科研潜艇。未确认模型的修改及再分发许可，根目录 LICENSE 查询未命中。
- 项目是完整探索体验，未取得可独立使用的模型授权。

### lilmonsterbasu/dead-weight

- 维护账户为 lilmonsterbasu。[固定提交](https://github.com/lilmonsterbasu/dead-weight/tree/ef9647a16aa4ac456ff4c4a5a5d88d9ae05e2fa4)
- 提交号 `ef9647a16aa4ac456ff4c4a5a5d88d9ae05e2fa4`
- 根目录 README.md 和 LICENSE 查询均未命中。模型作者和适用许可未核实。
- 无法确认素材出处、使用与修改条件，排除。

另有海冰场景与仿真项目等标题命中，按主题排除。未核查或获取仿真程序。候选许可说明仅解释本次筛选，未对其内容再授权。未找到同时满足独立可编辑、明确准许使用与修改、无拆包、虚构非工程外壳要求的素材，因此改用原创造型。

## 本组交付物

六款轮廓、曲面网格、侧饰、色带、图案、程序绘制的图集、展示和导出代码均为本次 F25 原创。没有纳入第三方模型、贴图、商标、外部代码包、字体文件或 v0 游戏代码。无外来模型署名或同许可分发义务。用户未指定对外发布许可，本包未另行授予公众开源许可。前述候选的许可不适用于这批自制作品。

测试环境使用现有 Chromium、Playwright、Three.js、Blender 和本机图像排版工具，仅用于验证与制图，不随包分发。系统字体仅用于栅格文字与预览页显示。
