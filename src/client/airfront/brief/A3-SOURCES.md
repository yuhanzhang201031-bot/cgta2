# A3 素材来源与许可

## 实际使用的外来美术资产

Kayque Rotondo 的 [Nature & Countryside Low Poly 3D Models](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/README.md) 采用 [CC0 1.0](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/LICENSE)，可商用、修改和再分发。采用提交 [b0a362a284ca48d5d4dd2e6036de2ac5468183c2](https://github.com/kayquer/nature-countryside-low-poly-3d-models/commit/b0a362a284ca48d5d4dd2e6036de2ac5468183c2)。逐件核对 Git blob 后保留原件于 `deps/`。许可原文见 [Kayque-CC0.txt](deps/Kayque-CC0.txt)，Git blob 为 `6ca207ef004cb69d03041e7e5c288a2be4968045`。

| 文件 | 用途 | Git blob |
| --- | --- | --- |
| [rock.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/rock.glb) | 滩石及碎屑 | `2a8c36f38569054cb07cc457aff724ff40cc25d1` |
| [rock_large.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/rock_large.glb) | 海蚀柱周围与崖脚双岩块 | `c7e1c9134a8e4d3d8b9f6f307927a411c1418380` |
| [broadleaf_tree_large.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/broadleaf_tree_large.glb) | 近景田界阔叶树 | `2933275a4d9f82486230e5137e51c511039895d9` |
| [grass_tuft_green.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/grass_tuft_green.glb) | 崖顶草簇 | `511358323f5e5e7374891b3166211b2450885a47` |
| [bush_green.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/bush_green.glb) | 崖顶矮灌丛 | `d398cb0bcce3f616ddb1990209214d0de2bcdd76` |

构建时读取原模型的位置和顶点色，根据地表三角形插值定位，调整尺度、朝向、亮度、贴图和底部遮暗，合并至近景植被和碎石节点。远景树冠用简化轮廓替代，保留种子和分布。未采用该仓库的建筑或其他场景物件。

Rob Tuytel 的 [Pebble Ground 01](https://polyhaven.com/a/pebble_ground_01) 来自 Poly Haven，采用 [CC0 1.0](https://polyhaven.com/license)。取自 [zuujis-cc0 的 GitHub 镜像](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-4/blob/3adff909ed25335d6e8eaa455e9221ff6519a91e/README.md)，固定提交 [3adff909ed25335d6e8eaa455e9221ff6519a91e](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-4/commit/3adff909ed25335d6e8eaa455e9221ff6519a91e)。[原始漫反射贴图](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-4/blob/3adff909ed25335d6e8eaa455e9221ff6519a91e/pebble_ground_01/1k/pebble_ground_01_diff_1k.jpg) 保存为 `deps/pebble.jpg`。依 [MANIFEST.tsv](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-4/blob/3adff909ed25335d6e8eaa455e9221ff6519a91e/MANIFEST.tsv) 校验 531,564 字节和 SHA-256 `bd058dc96c0d972b2caab621fc837698280052595da393a3c38965c3bcc783f6`。Git blob 为 `4ca054d79dc3517de221c9b09448734bc27bf1c8`。缩小、提亮并调整对比度用于潮间带和碎岩。许可原文见 [PolyHaven-CC0.txt](deps/PolyHaven-CC0.txt)，[仓库许可](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-4/blob/3adff909ed25335d6e8eaa455e9221ff6519a91e/LICENSE) 的 Git blob 为 `0e259d42c996742e9e3cba14c677129b2c1b6311`。

两组仓库检索均只返回 `main` 分支。模型库查阅 8 条提交记录，并核对早期 [葡语目录](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/4cb6d2846dfb40289e69714462670ecd48c9adae/README.md) 和 [pedra.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/4cb6d2846dfb40289e69714462670ecd48c9adae/modelos/pedra.glb)（历史 blob `1e9518e500fa7128964de977a6e37510e00fbccd`）。贴图库查阅两条提交记录及[早期说明](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-4/blob/a9f20801b6aa82f1bd914f94bbffcdfdd9ec5c40/README.md)。交付件统一采用上表固定版本。

## 检索记录

GitHub 仓库检索使用以下 12 组原词，在本次返回结果中均未直接命中整套双岸资产。随后分项限制 github.com 再搜，结合 V175M9 的 histmaps 来源记录回查作者独立仓库。

- `chalk cliffs coastline terrain 3D`
- `white cliffs Dover glTF`
- `seaside cliff rock CC0`
- `ocean foam texture CC0`
- `beach sand textures CC0`
- `farmland fields procedural terrain`
- `hedgerow low poly vegetation`
- `nature kit CC0 trees rocks`
- `CC0 textures grass terrain`
- `Kenney nature kit glTF`
- `coast terrain gltf sea waves`
- `procedural island shoreline waves threejs`

下表的候选链接仅用于复查检索过程，使用的原件及授权以本页上方清单为准。

| GitHub 限域检索 | 代表结果 | 判断 |
| --- | --- | --- |
| `site:github.com CC0 rocks gltf low poly nature kit Kenney trees` | [TMHSDigital/Free-Game-Dev-Assets](https://github.com/TMHSDigital/Free-Game-Dev-Assets) | 目录类结果，转查作者发布的独立 GLB。 |
| `site:github.com CC0 seamless beach sand gravel coastline textures` | [konradp/PiratesPublic](https://github.com/konradp/PiratesPublic) | 可见沙滩材质署名记录，转查有文件清单的镜像。 |
| `site:github.com CC0 PBR grass ground texture pack terrain` | [zuujis-cc0/polyhaven-textures-ground-and-terrain-4](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-4) | 查到 Poly Haven 地表镜像，采用其中 Pebble Ground 01。 |
| `site:github.com chalk Dover white cliffs coastline 3d model gltf` | [EggyStudio/3DEngine](https://github.com/EggyStudio/3DEngine) | 未找到适配本地米制双岸断面的成品白崖。 |
| `site:github.com coastal waves foam textures water CC0` | [gokayfem/shader-skills](https://github.com/gokayfem/shader-skills) | 结果以着色器和水面实现为主，本包需内嵌静态纹理和独立可选动态效果。 |
| `site:github.com nature low poly hedges trees 3d glb CC0` | [Ariescar/gobkit-free-assets](https://github.com/Ariescar/gobkit-free-assets) | 结果以通用资产库为主，改用同一位作者的草、树、灌木。 |
| `site:github.com farmland fields landscape procedural fields polygons threejs` | [enestaylan/roamwright](https://github.com/enestaylan/roamwright) | 结果多为通用场景生成器，未找到能匹配同一断面的连片田野 GLB。 |
| `site:github.com low poly sea cliffs ocean terrain island CC0 gltf` | [saturadev/vacation-island-unity](https://github.com/saturadev/vacation-island-unity) | 结果多为整岛场景或目录，未找到符合双岸地形及面数上限的整套模型。 |

检索后原创部分包括双岸轮廓、白垩断面与层理、四座海蚀柱、海面起伏、浅水碎浪与法线、田块和田埂、田垄、草皮纹理、远景树冠、两级网格生成、渲染与测量工具。无真实地理取样。包内美术原件均为 CC0，未引入 GPL 或授权不明素材。CC0 适用范围限于上述源素材。

## 对照依赖

对照从用户提供的 V175M9 完整只读副本载入 `src/client/ext/histmaps` 中的云白岬和天空。相机、天空和原版渲染器只用于实渲对照，独立 GLB 内未嵌入游戏源码或天空资源。渲染依赖为 [Three.js 0.186.1](https://www.npmjs.com/package/three/v/0.186.1)，three.js authors，[MIT](https://github.com/mrdoob/three.js/blob/r186/LICENSE)。本次 npm 包按 V175M9 的 package-lock.json 核对 SHA-512。渲染复测使用本地安装的依赖，交付包中没有 Three.js 库副本。
