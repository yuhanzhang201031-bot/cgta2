# E5 来源与许可

检索于 2026-12-26。仅核对通用民用仪表、钟面和许可。没有采用外部模型、照片、字体文件、贴图、源码片段或游戏拆包资产。

## 原件和新增内容

- 唯一底稿为用户提供的 Wings-of-Peace-Merged-Source.zip v0，21,972,211 字节。原件为用户的私有文件，无公开地址。原包中的来源和许可原样保留。
- ZIP 的 1,018 项已通过 CRC。SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。
- 位置与折线来自本包的 `galleryCabin.ts`、`galleryPanel3d.ts` 和对应机型的画面配置。模型选择依据为 `galleryCabinSpecs.ts`、`galleryCabinNewJets.ts`、`instrumentLayouts.ts`、`cockpitInteriorSpecs.ts`。只检查了 `fgCockpit.ts` 的独立来源注册和接管位置，未引入其模型或贴图。
- `f14d`、`su35`、`av8b`、`f117`、`mig29` 各自的面板布局、凸起网格、程序画布、图案和色板由本项目 E5 组在此次任务中创建。无外部作品 URL，未附加第三方授权要求。新增代码按项目方安排使用，不擅自为底稿或新增作品声明开源许可证。
- 原项目运行库 [Three.js](https://github.com/mrdoob/three.js) r186，由 three.js authors 创作，MIT。保留原件 `licenses/three.txt` 的版权及许可全文，分发含库代码的副本时一并保留。补丁没有打包依赖。测试工具为本地 TypeScript、esbuild、Playwright Core 和 Chromium，均不随补丁再分发。
- 文字采用运行环境的系统字体，通过 Canvas 生成。截图仅用于私下比对原件与样板。项目中既有材质、舱体、侧边结构及苏式铭牌仍由原程序绘制。

## GitHub 检索记录

GitHub 仓库检索分别使用 `"aircraft instrument panel" three.js`、`"analog gauges" "three.js"`、`"aircraft gauges" canvas`，各取前 8 项，连接器本次均返回空列表。再通过公开网页检索 `site:github.com Three.js analog dial gauge 3d canvas round aircraft clock model open source license civilian gauges` 和 `site:github.com animated analog dials gauges canvas license MIT canvas-gauges`，核对以下候选。

| 仓库及作者 | 许可和附带义务 | 决定 |
| --- | --- | --- |
| [Mikhus/canvas-gauges](https://github.com/Mikhus/canvas-gauges)，Mykhailo Stadnyk | [MIT](https://github.com/Mikhus/canvas-gauges/blob/master/LICENSE)，复制实质部分须保留版权和许可通知 | 提供可配置的二维 Canvas 表盘，缺少现成的折面、玻璃、针轴结构及五套布局。未引入。 |
| [townofdon/three-js-clock](https://github.com/townofdon/three-js-clock)，仓库维护者 townofdon | 仓库主页及文件列表未确认明确的修改与再分发许可，附加义务无法核实 | 单独时钟。授权证据不足，未引入。 |
| [skyhop/flight-indicators](https://github.com/skyhop/flight-indicators)，作者未核实 | 页面未能读取，许可与义务未知 | 未核实的检索线索，未引入。 |

以上记录只说明本次检索范围。自建能将机型样板放在同一坐标系中，单独控制英俄文图案、凹凸层次和两档几何量，同时保持静态。
