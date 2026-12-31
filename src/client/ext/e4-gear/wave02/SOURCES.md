# E4 第二批来源、检索与许可记录

## 项目来源

- 唯一机体底稿为用户提供的私有附件 Wings-of-Peace-Merged-Source.zip v0，原件大小 21,972,211 字节，SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。Library 原件号为 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`。无公开 URL。按原文件保留“钢铁前线 / Steel Horizon”外观模块署名，各机型未另列个人作者。用户授权范围为本项目内的美术适配，未核实公开再分发资格，未给原档指定新许可证。
- 名单比对仅使用 `src/client/flightRoster.ts` 中的原有 ID。预览根据 `v0.json` 核对十份原有客户端外观文件的 SHA-256，先将 CRLF 统一为 LF。JS 依赖采用外观白名单，两个 specs 文件只取下列机型的外形定义与必要的形状辅助片段。底稿和 v0 的十份源码均不随差异包重发。
- 作者 Dot E4 为用户项目编写本批程序化轮胎、轮辋、外支柱、盖板、手动外观动画、演示与验收文件。沿用本组第一批自制的局部网格生成方法与分屏工具，使用独立版本。原版补丁的 SHA-256 为 `d28e619f71e6520ef8828bf511094d5eb7524e39919fd0f5ffff27a9da8a861b`，无公开 URL。它不是运行前置条件，未复制第一批的机型定义或修改原文件。
- 新增网格由 E4 的本地代码生成，采用顶点色，无外部模型、图片、字体、游戏拆包或第三方纹理。仅为《和平之翼》提交，未添加公开许可证。外部候选均未引入，无新增第三方模型的署名、费用或许可证随附要求。对照图是这个本地画室的真实浏览器截图，包含用户私有模型外观，供项目内部审核。

## 逐项适配来源

下表全部记录的作者、私有原件、许可与保留声明要求均同上。各机型的轮色、刻纹、盖板、侧别和数量详见 README 逐项表。newjets 采用其 specs.js、buildJet.js 及配套外观模块。coldwar 采用其 specs.js、shape.js、kit.js 的相关外观片段及同一 newjets 构建器。两组均从 v0 原有轮胎副本取局部位置。

| v0 ID | 外观目录 | 本地自建的适配原因 |
|---|---|---|
| mig29 | ext/newjets | 并排前轮与主盖内移需按原外壳分别适配 |
| su25 | ext/newjets | 左偏前轮需保留外侧轮面 |
| a10 | ext/newjets | 右偏前轮、主轮上方有原蒙皮遮挡 |
| tornado | ext/newjets | 保留原并排双轮和银灰装饰边 |
| f5e | ext/newjets | 薄翼下需缩短上缘饰套 |
| viggen | ext/newjets | 横向并排前轮与纵向串列主轮并存 |
| kf21 | ext/newjets | 需避开蒙皮落差，采用冷色切角盖板 |
| mig19 | ext/coldwar | 低矮轮组的盖板在翼缘内侧 |
| mig25 | ext/coldwar | 主轮上方蒙皮有落差，使用收窄的饰圈 |
| su24 | ext/coldwar | 三处双轮需保留各自的横向间距 |
| yak38 | ext/coldwar | 短主盖和蓝绿配色，原前盖与外壳合批 |
| su47 | ext/coldwar | 前双轮、翼缘装饰内移与深色切角 |
| f100 | ext/coldwar | 保留原单轮位置，暖灰饰套和八孔轮面 |
| a4 | ext/coldwar | 适配白色短盖内侧的红色边线和七孔轮面 |
| yf23 | ext/coldwar | 蒙皮高低差和蓝灰大切角盖板 |

## 第二批优先检索

先在 GitHub 仓库中检索下列组合。三项查询都没有返回备选仓库。无可核对的候选作者、资产 URL 或许可，未尝试引入未经许可的文件。这些检索不代表网上不存在其他可用模型。

| 查询 | 检索入口 | 采用情况 |
|---|---|---|
| `"aircraft wheel" lowpoly obj glb` | [GitHub](https://github.com/search?q=%22aircraft+wheel%22+lowpoly+obj+glb&type=repositories) | 无 |
| `"landing gear" CC0 glTF` | [GitHub](https://github.com/search?q=%22landing+gear%22+CC0+glTF&type=repositories) | 无 |
| `"aircraft tyre" "three.js"` | [GitHub](https://github.com/search?q=%22aircraft+tyre%22+%22three.js%22&type=repositories) | 无 |

第一批已经筛过的通用候选也没有针对本次并排、偏置和串列位置的分层资源。下方保留上次记录，以区分此前调查与本批新增检索。没有重新下载这些候选。

## 第一批历史检索记录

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
