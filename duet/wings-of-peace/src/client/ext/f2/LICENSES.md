# F2　｜　来源与许可记录

## 实际交付的资产

| 资产 | 制作与作者 | 来源及版本 | 第三方许可证和附加义务 |
|---|---|---|---|
| q5 外形、材质与标记 | 本次 F2 任务原创，OpenAI Codex | art.js 内 q5 及绘制函数，首版 F2 | 未引入第三方模型，无上游提交、署名、同许可或源码附带义务 |
| jh7 外形、材质与标记 | 本次 F2 任务原创，OpenAI Codex | art.js 内 jh7 及绘制函数，首版 F2 | 同上 |
| jf17 外形、材质与标记 | 本次 F2 任务原创，OpenAI Codex | art.js 内 jf17 及绘制函数，首版 F2 | 同上 |
| 画廊、着色器、适配器与检查脚本 | 本次 F2 任务原创，OpenAI Codex | 本目录内交付版本 | 未捆绑第三方程序、字体、照片或纹理 |

本组为用户项目提供可使用、修改的原创源文件。没有为用户项目另设对外开源许可。所有纹理均由本包的 Canvas 绘制，包括图案、数字和风化效果。图包是这些源文件的实机浏览器渲染结果。未提取其他游戏资产。

## GitHub 检索先于自制

使用 GitHub 仓库及代码搜索，并以 site:github.com 限定网页补查。关键词和返回范围不足以证明网上从无合适模型，只说明本轮没有找到同时具备型号相符、来源清楚、授权可修改且符合纯外壳范围的可用资源。

- 强-5　检索 `"Nanchang Q-5"`、`"Q-5" Fantan`、`"Q-5" flightgear`、`"强-5" 模型`、`Q-5.glb`、`Fantan.gltf`、`"Q5.obj" "Nanchang"`、`"Nanchang Q-5" "3D" .obj`、`Q-5.blend`。未找到已核实署名与可修改授权的适用外形。部分命中为无关的汽车配置或文本。
- 歼轰-7　检索 `"JH-7" aircraft`、`"FBC-1" 3d`、`"JH7" flightgear`、`"飞豹" 3D`、`JH-7.glb`、`JH7.gltf`、`JH-7.obj`、`FBC-1.obj`、`JH-7.blend`、`"jh-7" "3d" "CC-BY"`。找到文件名引用与无关的配置、模组清单，没有经核实可单独采用的外壳。
- 枭龙　检索 `"JF-17" model 3D`、`"JF-17" Flightgear`、`"JF17" gltf`、`"FC-1" Xiaolong model`、`"JF-17" Thunder Blender`、`"枭龙" glb`、`JF-17.glb`、`JF17.gltf`、`JF-17.blend`、`JF17.obj`、`JF-17.obj` 和 `"jf-17" "3D" "GLB" CC-BY`。出现第三方候选网页和测试夹具，未能从 GitHub 建立逐件可核实的授权链。
- 补查各型号英文别名与 `3d aircraft artwork gltf OR glb OR blender model license`、`3D OBJ model creative commons CC0 CC-BY` 的组合。

## 有关候选的固定证据，均未导入

| 记录及固定提交 | 署名与许可线索 | 决定 |
|---|---|---|
| [Vyrtuoz/Tacview](https://github.com/Vyrtuoz/Tacview/tree/fa34e7726016ce47b99e2aaec8444780b2d9603e) | Vyrtuoz 为仓库所有者。根目录 [LICENSE.txt](https://github.com/Vyrtuoz/Tacview/blob/fa34e7726016ce47b99e2aaec8444780b2d9603e/LICENSE.txt) 为 GPL v3 文本。 | 结果为 JH-7.obj 和 JF-17.obj 文件名所在的索引，未据此认定模型作者和逐件授权。未获取网格。若另行采用 GPL 资产，需核清适用范围、保留声明、注明修改并满足对应源文件与再分发条件。 |
| [Tang-jinkun/ISE](https://github.com/Tang-jinkun/ISE/tree/a69bda3cedaa39fcc4aa6136d15b785b2102bab1) | 仓库所有者 Tang-jinkun，未在常见根目录许可文件中核实资产许可。 | JF-17.glb 作为测试和文档字符串出现，不能确认对应模型可修改。 |
| [HumayunSaghir/SkyBreak 候选清单](https://github.com/HumayunSaghir/SkyBreak/blob/ce3468de2a7b516e8fefe758d9ec2853593220ca/build/models/CANDIDATES.md) | 清单由 HumayunSaghir 仓库提供，列有 Jeyhun1985、KojfDiscord、Chenzoss、Haiqa Arif 等外站候选，标记 CC BY 4.0，未独立核实。 | 丢弃游戏来源或带挂载的条目。其余仅是外站链接，未核实原始授权或来源，未下载。若使用获证 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 作品，需署名、保留来源和许可链接、注明改动。 |
| [HDElectronics/Fox3-Academy 资产调研](https://github.com/HDElectronics/Fox3-Academy/blob/769e48d45b8307414bc456bc42dff3b07e2ca080/docs/research/aircraft-assets.md) | 仓库作者 HDElectronics，文档对外站候选只转述署名许可，未核实网格作者。 | 调研文档未完成该型号来源核准。未采用。 |

上表是排除记录。没有将仓库许可推定为外链文件的许可，也没有下载或运行任何候选项目。

## 独立验证依赖

浏览器直开预览采用原生 WebGL 2，不依赖外部库。可选适配器测试使用本机 Three.js 0.186.1，作者 three.js authors，项目为 [mrdoob/three.js](https://github.com/mrdoob/three.js)，许可 MIT。原样保留的 MIT 文本见 THREE-LICENSE.txt。若分发该库或其实质部分，须保留版权和许可声明。本包未携带该库。测试所用 npm 构建未从 GitHub 拉取，未确认上游提交，记录实际文件 SHA-256 如下。

- three.core.js　9edde002b066a9a05676a6127f67735b62baf399bdea529f2f7e31657da769e6
- three.module.js　9052042d676cb0fdc1ddfefe193053f34b7ac0513a616fdac4535d49987812ea

Playwright、Pillow 和 Chromium 只用于本地验证，均未分发。

