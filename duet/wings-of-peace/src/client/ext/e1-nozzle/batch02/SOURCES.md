# E1 第二批 · 来源与许可

## 底稿与署名

唯一外形底稿为用户亲自提供的 Wings-of-Peace-Merged-Source.zip v0，共 21,972,211 字节。校验值为 SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。ZIP 含 1,018 个条目，所有 CRC 校验通过。

- Library ID 为 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`，底层文件 ID 为 `file_00000000a7c09211ba12b1843fbc60a1`。
- 原版美术的作者、声明和许可按用户底稿保留。v0 为用户私有输入，无公开来源网址。只为本项目本地展示读取必要画面。未另行许可或分发原版代码或整机。
- E1 第二批绘制新饰面和轮廓，沿用 E1 首批自建的界面骨架、纹理笔触工具和验收方法，保留第一批原件。工具来源为首批自建源码 ZIP，SHA-256 `983abc23908f746fcc89b924e0508bdf7b2c235502ca2d6ed8c163aa0665e39c`。没有复制首批五架样板的装饰网格或预览名单。
- 新增装饰件、固定种子纹理与局部展示状态由 E1 为用户项目自建，无外部资产网址及附加第三方模型声明义务。不得据此推断整机或底稿获得开源或外发许可。

## 逐项追溯

路径前缀为 `src/client/ext/newjets/`。前六架直接按 v0 的 flightRoster 美术标识核对。其余六架来自 v0 既有的 restoredJets 外形名单，已核对过滤后仍在名单中。注册代码未执行。每项均保留用户 v0 署名和使用范围，模型无替换；新增部分均为 E1 自建、美术展示专用。每款的独立修饰见 README.md。

| ID | 用户提供的 v0 外形 | E1 自建记录 |
|---|---|---|
| mig29 | specs.js 第 17–36 行 | 银蓝细褶与斜线，分置双口 |
| su25 | specs.js 第 59–78 行 | 宽片与压环，双直口 |
| tornado | specs.js 第 119–136 行 | 紫褐交错叠片，双圆口 |
| f5e | specs.js 第 155–172 行 | 冷银长楔和双划痕，双圆口 |
| viggen | specs.js 第 175–192 行 | 雾蓝折线及琥珀边，单圆口 |
| kf21 | specs.js 第 195–209 行 | 石墨尖齿，双圆口 |
| f104c | studies.js 第 5–21 行 | 密银亮片，单圆口 |
| hunterf6 | world.js 的 hunterf6 项 | 旧铜双点，单直口 |
| canberrab2 | world.js 的 canberrab2 项 | 银灰压边，远隔双口 |
| md450 | world.js 的 md450 项 | 青灰带和铜环，单直口 |
| g91r3 | world.js 的 g91r3 项 | 暗紫短线，单直口 |
| j35f | world.js 的 j35f 项 | 琥珀折面与深褐边，单圆口 |

渲染辅助文件均在 v0.json 中逐文件锁定。v0 的 render/rotorPaint.ts 仅取静态贴画片段，render/models_air.ts 仅取画面坐标及静态贴画的定位片段。没有运行混合模块、整站、原始游戏入口或外部项目。

## GitHub 优先检索

2026-12-26，本批从 GitHub 仓库名称和描述检索可明确使用和修改、非游戏拆包的独立视觉装饰。各查询上限 8 个仓库，接口均返回空列表。

- [“procedural” “thruster” “gltf” game art](https://github.com/search?q=%22procedural%22+%22thruster%22+%22gltf%22+game+art&type=repositories)
- [“sci-fi” “jet exhaust” low poly assets](https://github.com/search?q=%22sci-fi%22+%22jet+exhaust%22+low+poly+assets&type=repositories)
- [“nozzle petals” threejs art CC0](https://github.com/search?q=%22nozzle+petals%22+threejs+art+CC0&type=repositories)

本次查询没有找到既能贴合这 18 处既有画面、又具有独立分层和明确修改许可的现成装饰。自建便于保留 v0 中心贴画、细节层次与坐标。未下载、引用或修改外部模型、纹理或其他游戏数据。

## 已有工具及许可

下列软件未随 ZIP 再分发。原项目的许可文件原样保留。如后续分发相应依赖，需一并保留适用的许可、版权及通知文件。

| 作者或项目 | 来源与本地使用版本 | 许可和附加事项 |
|---|---|---|
| Three.js authors | [Three.js](https://github.com/mrdoob/three.js) 0.186.1 | MIT，保留版权与许可文本，原包 licenses/three.txt 保持不变 |
| Microsoft 和贡献者 | [TypeScript](https://github.com/microsoft/TypeScript) 5.9.3 | Apache-2.0，保留适用的许可、通知和变更声明 |
| Microsoft 和贡献者 | [Playwright Python](https://github.com/microsoft/playwright-python) 1.62.0 | Apache-2.0，仅用于本地回归检查 |
| Pillow contributors | [Pillow](https://github.com/python-pillow/Pillow) 13.0.0 | MIT-CMU，仅用于像素读取与差异检查 |
| Chromium authors、Sparticuz | [Chromium](https://www.chromium.org/) 143.0.7499.0、[打包工具](https://github.com/Sparticuz/chromium) 143.0.4 | 独立测试工具，遵守各自及内含第三方声明；未分发浏览器或工具包 |
