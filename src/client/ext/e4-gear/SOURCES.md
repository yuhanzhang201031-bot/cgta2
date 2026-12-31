# E4 资产来源与使用记录

## 约束与底稿

- 唯一底稿为用户发送的 Wings-of-Peace-Merged-Source.zip v0。大小为 21,972,211 字节，SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。
- 仅为本次用户项目制作。底稿作者及其与外部项目的关系按原档各处署名保留，整站再许可情况未核实。来源为用户私有附件，无公开分发 URL。此包不重新分发底稿模型、渲染库、公共文件或用户原 ZIP。
- `v0.json` 记录预览所依赖的外观文件及规范换行后的 SHA-256。入口通过 esbuild 内存模块选取外观片段。保留了原近景轮组作为左侧基线。参考模型的位置、原轮径和局部坐标只用于适配。
- E4 的新网格、顶点着色、接触阴影、滑条和对照页均由本组在本轮为《和平之翼》编写，作者记为 Dot E4，代码位置均为 `src/client/ext/e4-gear/`。没有套用外部游戏模型、原画、照片或贴图。无新增第三方美术授权义务。E4 未替原项目指定公开许可证。

## 分项来源

| 游戏内 ID | 外观底稿位置（相对 src/client） | 采用部分 | E4 新作与选择原因 |
| --- | --- | --- | --- |
| f14d | render/models_air.ts 的 F14、landingGear，render/airGearDetail.ts | 原轮位、机腹和机翼外壳 | 自建四轮、浅釉支柱、斜切红边盖。补足主支柱至可见蒙皮的空隙 |
| su35 | 同一构建器的 SU35 和 shapeStudies.su35，render/serviceBays.ts 的轮舱 | 原轮位和弧形蒙皮舱盖 | 自建双前轮、青绿轮毂与短主盖。展示副本保留原盖并减少主盖转角，避开轮心 |
| av8b | ext/newjets/specs.js、buildJet.js、contours.js | 中线双轮、左右小轮的位置和原外壳 | 自建不同尺寸的三种轮面与翼下饰条，现成通用组没有匹配的四个挂点 |
| f117 | 同上，f117 外形 | 原三轮和折面外壳 | 自建短深色切角盖、五边形凹纹与冷灰轮辋，减少浅色盖对折面外形的干扰 |
| mig21 | 同上，mig21 外形 | 原三轮、轮径和窄机腹外壳 | 自建六孔绿轮毂、偏置短架和浅灰折边盖，适配窄腹部 |

以上五行均沿用用户提供的私有原件，无额外链接、作者主张或独立授权。未对五架之外的任何模型提议替换。外观分组由原包决定。

## 检索顺序与排除记录

本轮首先通过 GitHub 仓库搜索，再检索公共模型目录。只核阅检索结果和许可说明，未下载候选模型。以下许可描述仅说明筛选依据。

| 检索词或候选 | 作者或提供者与 URL | 许可与附加条件 | 结论 |
| --- | --- | --- | --- |
| GitHub，`"landing gear" three.js model` | [claudiu1910 / turbofan-explorer](https://github.com/claudiu1910/turbofan-explorer) | 仓库根目录 LICENSE 查询返回 404，未确认单独模型的可修改、再分发许可，其他义务未知 | 排除。公开可见性不足以确认授权 |
| GitHub，`"aircraft wheel" gltf`，`"landing gear" low poly 3d asset` | 两项仓库查询均未返回候选 | 无 | 未使用 |
| 公共检索，`site:github.com free CC0 aircraft landing gear wheel game asset glb obj 3d model lowpoly` | 未发现明确适配五种轮位和近远景的独立 GitHub 组件 | 无 | 未使用 |
| 公共检索，`aircraft landing gear only tire 3D game art asset GLTF free download CC0 CC BY commercial game` | [Mint · Airplane Landing Gear](https://mint.gg/free-3d-models/airplane-landing-gear)，页面列为 Mint Modeler 生成 | 页面标注 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，无强制署名要求 | 未引入。单件 18,856 三角形，未见与五架原轮位相配的独立分件和低细节版本 |
| 同一公开查询，通用整机 | [Vinish.dev · Aircraft](https://vinish.dev/free-3d-models/aircraft)，作者 Vinish.dev | 页面标注 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，如采用应署名、附来源和许可证链接、注明改动、保留适用声明且不施加额外限制 | 未引入。虽有可分离节点，但为通用整机造型，仍须针对五架重新制作轮位、轮辋与外盖 |

## 现有依赖

- [three.js](https://github.com/mrdoob/three.js) 及 BufferGeometryUtils，three.js authors，MIT。复用原项目依赖，不随补丁打包。分发库或其实质部分时须保留其版权和许可声明，已将测试版本所附原文置于下方。
- [esbuild](https://github.com/evanw/esbuild)，Evan Wallace，MIT。仅供本地预览构建，未打包。分发时保留其版权和许可。
- [playwright-core](https://github.com/microsoft/playwright)，Microsoft，Apache-2.0。仅供自动化验收，未打包。再分发时按其许可证保留声明、许可和适用的 NOTICE 并注明改动。
- 自动化检查用 [@sparticuz/chromium](https://github.com/Sparticuz/chromium) 141.0.0 的本地无头 Chromium，打包工具由 Sparticuz 维护，MIT，浏览器及其依赖各自适用原许可。本包不含浏览器及其任何依赖。

### Three.js 自带声明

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
