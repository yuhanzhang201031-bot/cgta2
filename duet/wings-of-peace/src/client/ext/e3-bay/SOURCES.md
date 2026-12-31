# E3 来源、检索和许可记录

## 指定底稿

用户交付的 Wings-of-Peace-Merged-Source.zip v0，21,972,211 字节，1,018 项通过 ZIP CRC 检查。原包 SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。原项目作者和权利归属沿用该包，无新外部授权声明。原包没有为以下各外观片段逐项标出作者和公开 URL，故按包内路径定位。保留项目原有许可、署名和再分发限制，不把原包另行打入差异包。

|原包路径，相对于 src/client|使用范围|
|---|---|
|render/models_air.ts|F-14D 与 Su-35S 的局部轮廓、外形修饰数据和盖面位置。F-14D 原盖仅按原长方形漆面摘样|
|render/airkit.ts|外壳和定位轮廓的纯几何辅助函数|
|render/serviceBays.ts|只使用第 1 至 69 行的网格裁切函数，在一次性副本上取 Su-35S 两片原漆面|
|ext/newjets/specs.js|AV-8B、F-117A、MiG-21bis 三个原外观的许可范围内数据，文件头标有“钢铁前线”|
|ext/newjets/buildJet.js|只取第 28 至 97 行的外壳截面辅助函数和第 836 至 845 行的静态外盖轮廓|
|flightRoster.ts|只用于核对游戏内 ID，不加载|

未使用 v0 的第三方座舱、展览页面、原图集或其他游戏素材。预览不运行原始模型注册表、整站入口或任何游戏系统。各原始文件的内容指纹随 `v0.mjs` 保存。

## 新作及依赖

|项目|作者或来源|网址或位置|许可和附加事项|
|---|---|---|---|
|五机盖面轮廓、双片动作和立体封边|本次 E3 独立绘制|panels.js|为本任务新作，无第三方模型许可和外部署名要求，未单设开源许可|
|五套饰纹、翼形图案、粒状漆面与暗面|本次 E3 独立绘制|paint.js|同上，无外部图片、贴图、字体或模型下载|
|对照装配和验收页|E3 基于用户提供的 v0 美术接口|本目录其他源文件|原包相关数据权利不变，预览读取原件，不在 ZIP 内重发底稿|
|three 0.186.1 含 OrbitControls|three.js authors|https://github.com/mrdoob/three.js|MIT，分发库本体或实质性部分时保留原版权及许可文本。使用项目已有依赖，未打包库|
|esbuild 0.25.12|Evan Wallace|https://github.com/evanw/esbuild|MIT，保留原版权及许可文本。本地构建工具，未打包|
|TypeScript 5.9.3|Microsoft|https://github.com/microsoft/TypeScript|Apache-2.0，再分发库时按原许可附许可文本、保留适用通知并说明修改。用作本地字面量解析，未打包|

## GitHub 优先检索

检索日为 2026-12-26 UTC。先用 GitHub 仓库名称与描述搜索，每项查看前 10 条。结果仅表示本次检索所见。

|ID|检索词 1|检索词 2|可引入的独立盖面模型|
|---|---|---|---|
|f14d|F-14D 3d decorative cover|F-14D 3d model|两项均未返回仓库|
|su35|Su-35S 3d decorative cover|Su-35S 3d model|两项均未返回仓库|
|av8b|AV-8B 3d decorative cover|AV-8B 3d model|两项均未返回仓库|
|f117|F-117A 3d decorative cover|F-117A 3d model|两项均未返回仓库|
|mig21|MiG-21bis 3d decorative cover|MiG-21bis 3d model|两项均未返回仓库|

另以 `aircraft panel texture 3D` 查 GitHub 仓库，未返回候选。再对公开 GitHub 页面检索以下三组词。

- `site:github.com aircraft panel seams textures rivets cc0 3D exterior aircraft detail texture`
- `site:github.com "F-14" OR "Su-35" "3D model" aircraft GLTF license`
- `site:github.com "AV-8B" OR "F-117" OR "MiG-21" "3D model" gltf aircraft license`

|代表性命中，均未下载或引入|作者或仓库所有者|排除理由及许可处理|
|---|---|---|
|https://github.com/WatchBambi/DCS-F-117|WatchBambi|其他游戏相关项目，素材独立来源和可修改授权未核实，排除，无引入义务|
|https://github.com/FGMEMBERS/F-15|FGMEMBERS|其他型号及其他模拟项目，非五机独立盖面，未核实单独素材许可，排除|
|https://github.com/fnplain/substance-painter-mcp|fnplain|工具说明，非盖面模型，不引入|
|https://github.com/FrederikHasecke/diffused-texture-addon|FrederikHasecke|材质工具，非所需资产，不引入|

未发现同时满足来源清楚、明确许可使用和修改、可作为独立装饰盖面、适配现有模型的外部资产。因此保留五个型号，用本组原创的程序网格和绘制替代外采。未提出更换底模的建议。
