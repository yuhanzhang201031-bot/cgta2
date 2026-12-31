# F10 素材来源和许可核对

本组先查 GitHub 的仓库说明、索引文件和许可信息，再开始绘制。筛选条件为可核实原作者、来源清楚、明确允许本项目使用和修改、允许随项目交付，并排除游戏拆包。检索结果仅反映本轮可见索引。

## 逐项来源

| 外观 | 作者或制作方 | 第三方模型许可 | 外部素材 URL | 外部固定提交 | 第三方附加义务 |
| --- | --- | --- | --- | --- | --- |
| X-32 | 和平之翼 F10 本次自制 | 无外部模型 | 不适用 | 不适用 | 无引入 |
| X-35 | 和平之翼 F10 本次自制 | 无外部模型 | 不适用 | 不适用 | 无引入 |
| 雅克-141 | 和平之翼 F10 本次自制 | 无外部模型 | 不适用 | 不适用 | 无引入 |
| 苏-75 | 和平之翼 F10 本次自制 | 无外部模型 | 不适用 | 不适用 | 无引入 |

几何、表面色块、翼尖图形、编号、展台图标及着色器均在本组生成。本次没有下载或改编第三方飞机网格、图片、纹理、字体或游戏提取物。没有擅自为项目指定开源许可证。本组版本用交付清单和网格摘要固定。

## GitHub 筛选

| 型号 | 本次检索词举例 | 排除原因 |
| --- | --- | --- |
| X-32 | `"Boeing X-32" model`、`"Boeing X32"`、`"X32" aircraft 3D`、`x-32.glb`、`X-32.blend`、`boeing_x-32` | 文件名命中的是人物模型、命名相似的人物骨架或分类标注。未找到来源和修改许可均可核实的飞机素材。 |
| X-35 | `"Lockheed X-35" model`、`"X-35" aircraft`、`"X35" aircraft 3D`、`x-35.glb`、`X-35.blend`、`lockheed_x-35` | 仓库检索出现 Northrop XB-35，型号不同。文件检索未找到可用目标。保留原有 F-35A 外观不动。 |
| 雅克-141 | `"Yak-141" model`、`"Yak141"`、`yak-141.glb`、`yak141.glb`、`yak-141.blend`、`yak-141.gltf` | 仓库名命中空的同名账号仓库。游戏来源的搜索结果不作为可用素材，未取用游戏文件。 |
| 苏-75 | `"Su-75 Checkmate"`、`"Checkmate" sukhoi`、`"Su75" aircraft`、`su-75.glb`、`su75.glb`、`su-75.blend`、`su-75.gltf` | Flyora 的说明提到文件名，无法证实网格作者或使用、修改及再分发条款。未获取该模型。 |

也用带有 `site:github.com`、型号、`glb gltf model license` 或 `CC-BY` 的组合补查。未采用任何仅凭文件可见性判断授权的结果。

### 未采用的代表性命中

- [Amashing0411 / frame-studio · CREDITS](https://github.com/Amashing0411/frame-studio/blob/cd951df148bf3c524b21fc20560004ae30da5098/public/models/CREDITS.md) 在人物目录列出 `x-32.glb`。条目署名 elbolilloduro。
- [Mesh2Motion / mesh2motion-app · manifest](https://github.com/Mesh2Motion/mesh2motion-app/blob/342da14956893dab0d2a4687588c2ce09f423e01/static/assets/manifest.json) 中的同名片段来自人物骨架。
- [FGMEMBERS / Northrop-xb35](https://github.com/FGMEMBERS/Northrop-xb35) 和 [Yaks1414 / Yaks1414](https://github.com/Yaks1414/Yaks1414) 仅根据仓库检索元数据排除，均未取用文件或提交。
- [priyanshukadukar / Flyora · README](https://github.com/priyanshukadukar/Flyora/blob/99ba01f5bec6692e9fb696050800ced95f6ef534/flyora/README.md) 仅用来核对文件名。限定仓库检索 `license`、`attribution`、`sketchfab`、`creative commons` 未得到可核实的模型授权。仓库账号无法据此视为模型作者。

## 仅用于交叉验证的渲染库

独立展台使用浏览器原生 WebGL 2。第二轮测试采用本机 npm 缓存中 [Three.js 0.186.1](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8)，作者为 three.js authors，版权年份 2010–2026。[MIT 许可](https://github.com/mrdoob/three.js/blob/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8/LICENSE) 要求在分发该库副本或实质部分时保留版权与许可通知。两个交付包均不含该库或其代码副本。

- 缓存附带的 npm 元数据 gitHead 为 `9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8`。
- 缓存包完整性为 `sha512-blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA==`。
