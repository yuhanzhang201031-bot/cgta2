# 来源与许可核对

## 底稿与范围

用户提供的私有 v0 是全部机翼底稿，文件名为 `Wings-of-Peace-Merged-Source.zip`。原件 21,972,211 字节，SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。1,018 个条目的 ZIP 校验通过。原件与全部借用的外观源码均留在用户项目中。清单 `v0-files.json` 标出本预览所需 16 份既有美术文件及其统一 LF 后的 SHA-256，用来防止行区间误配。

| 游戏 ID | 原作者 / 来源 | 许可及义务 | E2 新作 |
|---|---|---|---|
| f14d | 用户项目，`src/client/render/models_air.ts` 中 F14 | 沿用项目授权，仅本次私有审阅 | 翼根环饰、前缘和分段面贴图 |
| su35 | 用户项目，同文件 SU35 和原有外形修订，`airFinish.ts` | 同上，保留原美术与标识 | 冷蓝包边、盖板、后缘分色 |
| av8b | 用户项目，`src/client/ext/newjets/specs.js`、`buildJet.js` | 同上，保留原徽记 | 灰绿分片、紧固件、局部凸饰 |
| f117 | 用户项目，同上二文件 | 同上，保留原徽记 | 石墨折线、盖片、双后缘细节 |
| mig21 | 用户项目，同上二文件 | 同上，保留原徽记 | 银灰拼板、检修口、前缘收边 |

项目未在这些外观条目中逐一给出个人作者或公开链接。未新增整机、第三方模型、其他游戏拆包、图像贴图库、网络音频或字体。E2 新增的美术代码、程序绘制图案、展示动作和预览 UI 为本组本次制作，未另行赋予底稿开源许可。v0 的 `licenses/OPEN-SOURCE-MODELS.json` 中另列 MiG-21bis 座舱内部的 GPL-3.0 资产，本预览未加载或交付该座舱。原站的来源和许可文件保持原样。

## GitHub 优先检索

2026-12-26 通过 GitHub 仓库名称及简介搜索。下列链接可复现查询条件，结果数是本轮接口返回数，仅反映该范围。没有引入外部仓库素材，因此外部模型作者、永久链接、许可证和附加义务均不适用。保留五架已有外形，自建局部饰件，避免替换已配套的网格和涂装。

| 对象 | 查询 | 返回 |
|---|---|---:|
| 通用 | ["wing panels" "three.js" aircraft](https://github.com/search?type=repositories&q=%22wing%20panels%22%20%22three.js%22%20aircraft) | 0 |
| 通用 | ["aircraft" "panel lines" "three.js"](https://github.com/search?type=repositories&q=%22aircraft%22%20%22panel%20lines%22%20%22three.js%22) | 0 |
| 通用 | ["aircraft wing" gltf license:mit](https://github.com/search?type=repositories&q=%22aircraft%20wing%22%20gltf%20license%3Amit) | 0 |
| f14d | ["F-14D" "wing" "3d model"](https://github.com/search?type=repositories&q=%22F-14D%22%20%22wing%22%20%223d%20model%22) | 0 |
| su35 | ["Su-35S" "wing" "3d model"](https://github.com/search?type=repositories&q=%22Su-35S%22%20%22wing%22%20%223d%20model%22) | 0 |
| av8b | ["AV-8B" "wing" "3d model"](https://github.com/search?type=repositories&q=%22AV-8B%22%20%22wing%22%20%223d%20model%22) | 0 |
| f117 | ["F-117A" "wing" "3d model"](https://github.com/search?type=repositories&q=%22F-117A%22%20%22wing%22%20%223d%20model%22) | 0 |
| mig21 | ["MiG-21bis" "wing" "3d model"](https://github.com/search?type=repositories&q=%22MiG-21bis%22%20%22wing%22%20%223d%20model%22) | 0 |

## 项目依赖

- [three.js](https://github.com/mrdoob/three.js) 0.186.1，three.js authors，MIT。沿用 v0 的 `licenses/three.txt`，如再分发该库或实质部分，应保留原版权与许可文本。
- [esbuild](https://github.com/evanw/esbuild) 0.25.12，Evan Wallace，MIT。仅在本地打包预览到内存，未随补丁分发。再分发该工具或实质部分时应保留原版权与许可文本。
- 本补丁不含运行工具或依赖副本。公开发布及其他外部用途未经本轮核准。
