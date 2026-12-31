# F36　来源与许可

## 两项已采用的美术素材

仓库为 [Nature & Countryside Low Poly 3D Models](https://github.com/kayquer/nature-countryside-low-poly-3d-models/tree/b0a362a284ca48d5d4dd2e6036de2ac5468183c2)，作者 [Kayque Rotondo / kayquer](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/CITATION.cff)。两款均在作者专为素材包制作的巴西景观分组中，使用作者公开分发的独立 GLB。未从游戏客户端或其他成品中提取。许可原文 [CC0 1.0 Universal](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/LICENSE) 已随包附入 CC0-1.0.txt。引用作者为自愿署名。

### 巴拉那松 / Paraná pine / Araucaria

- 作者 Kayque Rotondo，固定提交 `b0a362a284ca48d5d4dd2e6036de2ac5468183c2`。
- [原始模型 parana_pine_araucaria.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/parana_pine_araucaria.glb)，96,640 字节，Git blob `1dde6ac4cfbce2c453f8279a32f58ac8e8b6343b`。
- SHA256 `2ab865d2b80e24401408b2947a7ab4f33cf17a6c1083a572dfa19b8870e2b8c6`。
- CC0-1.0，允许修改、再分发和商业使用，无强制署名、同许可传播或公开源码义务。保留作者和来源，许可不提供担保。
- 量化并索引原树干、枝条、树冠三角形，按 22 个冠团提取中心和半径。近中档添加本组针叶扇和树皮，远档简化主干与冠团。原始 720 面另留作同镜头参考。

### 号角树 / Cecropia / Embaúba

- 作者 Kayque Rotondo，固定提交 `b0a362a284ca48d5d4dd2e6036de2ac5468183c2`。
- [原始模型 cecropia_tree.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/cecropia_tree.glb)，87,088 字节，Git blob `ff621134ca823e11341ff1a8760432b934a110d7`。
- SHA256 `8cf6b9a463f134863b23dd36cde742b56088065cca10afd35890209f1cd1485d`。
- CC0-1.0，允许修改、再分发和商业使用，无强制署名、同许可传播或公开源码义务。保留作者和来源，许可不提供担保。
- 原树干和五个伞状冠簇确定枝叶位置。近景添加叶柄、掌状叶、干基和环痕，远景保留五簇叶扇与分枝。原始 648 面另留作同镜头参考。

这两类树都没有使用第三方纹理和运行脚本。trees.mjs 为按顶点位置与面颜色提取的几何表，保留五位小数。来源对照使用提取后的三角形、重新计算的法线与预览中的同一套光照，和作者原网页展示的灯光有差别。

## 检索与原创范围

先按 `cc0 low poly trees birch`、`Quaternius trees`、`low poly nature cc0` 在 GitHub 搜仓库。采用的两款树分别以烛台形高冠和分叉的掌状叶伞识别。另看过 [mintdotgg 的目录](https://github.com/mintdotgg/free-low-poly-models)，未引入其中任何文件。普通棕榈、针叶锥和球形阔叶与原版覆盖范围重叠，已排除。

- 向日葵检索 `sunflower cc0 3d model`、`sunflower low poly glb`、`site:github.com CC0 sunflower plant glb 3d crop`。未核实到可沿田垄实例化且具有分离花盘和花瓣的授权模型。
- 高粱检索 `3d crops cc0`、`3d models cc0 farm crops`、`site:github.com "sorghum" crops gltf CC0 model`。未找到可确认来源及授权、同时可保留直立红穗形状的候选。
- 狼尾草检索 `foxtail grass gltf`、`site:github.com "foxtail" grass low poly CC0 gltf models`。已查到的普通 12 面草丛缺少绒穗，且与原版 GroundCover 相似。未采用。
- 以上三类物种、所有叶片、绒穗、籽盘、树皮、土壤色图、垄纹、凹凸纹理和展示地形均由 F36 自行生成。无外部图片、字体、模型或音频请求。未把第三方 CC0 的许可扩张到项目自身代码。

## 预览依赖

- [Three.js](https://github.com/mrdoob/three.js)，Three.js authors，MIT。使用原工程锁文件固定的 [npm 0.186.1](https://registry.npmjs.org/three/-/three-0.186.1.tgz)，不是以其他 Git 标签替代。离线 HTML 内联 Three.js，已在 HTML 内与随附 THREE-MIT.txt 保留完整版权与许可，后续再分发保留。源码 ZIP 不含库代码。
- 原工程锁文件的归档校验值为 `sha512-blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA==`。本次本地 three.module.js 和 three.core.js 的 SHA256 依次是 `9052042d676cb0fdc1ddfefe193053f34b7ac0513a616fdac4535d49987812ea`、`9edde002b066a9a05676a6127f67735b62baf399bdea529f2f7e31657da769e6`。
- esbuild 0.25.12 仅用于生成独立预览。Node、Python、Chromium、Playwright 和 TypeScript 仅用于开发、验证或本地查看，不随包分发其二进制文件。
