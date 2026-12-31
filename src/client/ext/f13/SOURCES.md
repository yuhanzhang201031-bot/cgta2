# F13 · 许可与来源

## 本组新增

空警-500「云鹭」与 A-50「北辰」的曲面、装饰、数字、虚构尾徽、材质和预览灯光均由本组为此次委托独立编写。美术作者标记为和平之翼 F13（OpenAI Codex 辅助生成）。源码即生成模型所需的全部自制内容，无外部模型文件、贴图、照片或嵌入字体。两个型号均无第三方模型许可、上游地址、上游提交或附加署名要求。本次只私下交付，不对项目或自制内容另行指定公共许可证。

## GitHub 筛选记录

先查游戏外观，再查 GitHub 仓库、文件名与下列有许可的目录，最后决定自制。仅看仓库说明、美术资产名称与来源记录。未下载或使用拆包素材，未采用下列任何候选模型。

- 空警-500 仓库关键词有 `"KJ-500" 3D model`、`"KJ500" gltf`、`"空警-500" 模型` 和 `"KJ-500"`。文件名或素材索引用 `"KJ-500.glb"`、`"kj500.obj"`、`"KJ-500" extension:mtl`。未找到可核验、允许修改的完整同款模型。
- A-50 仓库关键词有 `"Beriev A-50" 3D`、`"A-50" aircraft blender`、`"A-50 Mainstay"` 和 `"Beriev A-50"`。文件名或素材索引用 `"Beriev A-50.glb"`、`"A50_Mainstay" extension:gltf`、`"Beriev A-50" extension:mtl`。未找到同时满足型号、来源及许可要求的外观。
- 进一步用 `"aircraft models" gltf` 和 `"aircraft" low poly models blender` 查找模型集。检索范围有限，不能由此推断公开网络上没有相应模型。
- E-3 因原包中已有相应整体轮廓，未开展新模型制作或素材引入。

### 候选目录与未采用理由

| 仓库署名或来源 | 固定版本与查阅页 | 作者所述许可与复用要求 | 本组结论 |
| --- | --- | --- | --- |
| amvlab | [91d835e8e851b2317fe79af291c9fed6153fd525](https://github.com/amvlab/aircraft-models/blob/91d835e8e851b2317fe79af291c9fed6153fd525/README.md) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，复用需恰当署名、链接许可证、说明修改 | 画廊列出客机、无人机和 eVTOL，未见所需两款 |
| Zuujis，CREDITS 标注由 Codex 为 Zuujis 制作 | [89c8edd14966e587d7dc1fbec628eabcf2a43092](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/89c8edd14966e587d7dc1fbec628eabcf2a43092/CREDITS.md) 及 [24 款预览目录 8e1bdf188767af14387b5b9e7462b92cbca6c048](https://github.com/zuujis-cc0/free-game-assets/blob/8e1bdf188767af14387b5b9e7462b92cbca6c048/previews/aircraft/README.md) | 作者声明其拥有的权利按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 放弃，署名可选 | 目录未见所需两款 |
| GoLocalNear，列明上游 FlightGear、Ysurac / FlightAirMap 与 Flightradar24 | [00d6a934afba5314e81d5b40a99f5aacdb51b953](https://github.com/GoLocalNear/livetaiwan-aircraft-models/blob/00d6a934afba5314e81d5b40a99f5aacdb51b953/README.md) 及[模型清单](https://github.com/GoLocalNear/livetaiwan-aircraft-models/blob/00d6a934afba5314e81d5b40a99f5aacdb51b953/docs/model-manifest.json) | 仓库声明 GPL-2.0-or-later，分发衍生内容须保留许可及版权说明、依相应条款提供对应源码。仓库亦说明一条上游链缺少单独许可文件 | 68 项清单未确认两款完整对应外观，未复用基型 |

以上附加义务是供溯源的仓库声明摘要。本包未复制上述模型库内容。

## 运行库

复用项目已有的 Three.js 0.186.1。作者为 three.js authors，固定提交 [9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8)。核对了源包锁文件、npm 版本提交及上游包版本。预览与模块通过标准导入使用它，交付 ZIP 不附运行库。分发库或其实质部分须保留 MIT 版权与许可声明。下附测试所用版本的许可原文。

```text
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
