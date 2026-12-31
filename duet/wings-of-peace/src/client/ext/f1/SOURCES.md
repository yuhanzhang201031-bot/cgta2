# F1 素材与许可证

## 本组采用情况

| 展品 | 制作 | 外部模型作者 / URL / 固定提交 / 许可证 | 附加义务 |
|---|---|---|---|
| f1-j6 歼-6 | F1 本次从空白绘制 | 不适用，无第三方网格、贴图或模型代码 | 无外部模型署名条件 |
| f1-j7 歼-7 | F1 本次从空白绘制 | 不适用，无第三方网格、贴图或模型代码 | 同上 |
| f1-j8 歼-8 | F1 本次从空白绘制 | 不适用，无第三方网格、贴图或模型代码 | 同上 |

本组模型、着色、贴花、预览和测试代码随和平之翼项目交付，可继续编辑。未引入游戏拆包或对外另行发布。没有代项目权利人指定新的开源许可证。

## 制作前的 GitHub 筛选

先通过 GitHub 仓库和文件检索，再对 github.com 作网页交叉检索。要求型号符合、明确允许使用和修改、有可靠来源并能固定到版本。搜索结果有索引及权限范围限制。

- 仓库检索分别使用 "Shenyang J-6"、"Chengdu J-7"、"Shenyang J-8"，各自再加 model。六次查询均未返回匹配仓库。
- 文件检索分别使用 "J-6.glb"、"J-7.glb"、"J-8.glb"，并以三个英文全称分别加 "blender"、以相应 .obj 文件名分别加厂名。出现词表、同名片段，未找到目标模型。
- 网页交叉检索使用 site:github.com 与各型号英文全称、3D、.glb / .obj / .blend、Creative Commons、CC0、low poly，以及“歼-6 歼-7 歼-8 3D 模型 GLB Blender 授权”等组合。

| 作者或仓库维护者 | 固定记录 | 许可与附加义务 | 处理 |
|---|---|---|---|
| amvlab | [aircraft-models 说明](https://github.com/amvlab/aircraft-models/blob/91d835e8e851b2317fe79af291c9fed6153fd525/README.md) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，使用时署名、附许可链接并说明修改 | 目录为客机、eVTOL 与无人机，无三款目标。未使用。 |
| phmatray | [museum 文件清单](https://github.com/phmatray/museum/blob/0b6c9b42705c20a4d6fb788bd65588b061e451c3/public/assets/pnj/pnj.json) | 未核实为适用的飞机模型许可，无采用义务 | 命中 pnj-6.glb 和 pnj-7.glb 字符串，非目标。未使用。 |

## 仅看外观的公开页面

仅浏览站外展品缩略图以辨别大轮廓，没有下载模型、依照片提取工程数据、临摹涂装或打包照片。照片版权归各原作者，非本包授权素材。

- [歼-6 展示照片，OldJets](https://www.oldjets.net/shenyang-aviation-museum-chin.html)
- [歼-7I 外观照片，ABPic](https://abpic.co.uk/pictures/model/Chengdu%20J-7I)
- [歼-8I 外观照片，Secret Projects](https://www.secretprojects.co.uk/threads/shenyang-j-8i-finback-a.36251/)

## 测试依赖

离线预览采用浏览器原生 WebGL 2，不含第三方运行库。另用 v0 锁定的 Three.js 0.186.1 做适配验证，作者 three.js authors，固定版本为 [mrdoob/three.js 9b4a2ac](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8)，[MIT 许可证](https://github.com/mrdoob/three.js/blob/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8/LICENSE)。若后续分发 Three.js 源码或其重要部分，需保留其版权及许可声明。此次两个 ZIP 均未分发库文件。使用缓存发行包前，已按项目 lockfile 校验 SHA-512，值为 `blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA==`。
