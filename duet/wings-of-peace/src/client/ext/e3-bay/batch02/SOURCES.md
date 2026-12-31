# 取材、检索与许可

## 底稿和预览输入

唯一底稿为用户提供的 Wings-of-Peace-Merged-Source.zip v0，21,972,211 字节。ZIP CRC 校验 1,018 项。SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。

以下引用采用包内相对路径。v0 未逐项提供原作者或公开 URL，归属与许可沿用用户原项目，保留其署名和使用限制。原项目文件不随源码包分发，展台从本地原件读取。原件内容指纹保存在 catalog.mjs。

|源文件，相对 src/client|引用范围|
|---|---|
|flightRoster.ts|只核对游戏名册和 ID，无执行|
|render/airkit.ts|纯几何辅助模块，仅取翼面形状用于位置示意|
|ext/newjets/specs.js|mig29、tornado、f5e、viggen、kf21 的外观摘样，声明行 17、119、155、175、195|
|ext/newjets/buildJet.js|第 28 至 97 行外壳几何和第 836 至 845 行原盖漆面轮廓，未运行整机入口|
|ext/coldwar/specs.js|mig25、su15、su24、yak38、su47、f101、yf23 的原外形，声明行 116、153、183、199、243、287、439，另取外壳美术修形参数|
|ext/coldwar/shape.js|第 18 至 61 行纯轮廓重采样，另取对应 7 条造型数据及两条尾部外形修订|

## 新作和工具

|对象|作者或来源|路径或链接|许可和附加事项|
|---|---|---|---|
|第二批 12 套图形、色板、封边、底纹、背面和展示动作|E3 本次自建|surface.js、cover.js|没有引入第三方模型或纹理，无新增第三方美术署名义务。未另设开源许可|
|展台与对照页、检查工具|E3 本次自建，使用上述原包外观数据|本目录其余源文件|用户原项目保留原有权利。未外发或公开发布|
|Three.js 0.186.1 及 OrbitControls|three.js authors|https://github.com/mrdoob/three.js|MIT，分发库本体或实质性部分时保留原版权与许可文本。使用项目既有依赖|
|esbuild 0.25.12|Evan Wallace|https://github.com/evanw/esbuild|MIT，保留版权与许可声明。只用作本机打包工具|
|TypeScript 5.9.3|Microsoft|https://github.com/microsoft/TypeScript|Apache-2.0，分发库时保留许可及适用通知并标注修改。仅用作字面量解析|

上述依赖未随补丁打包。验证用 Chromium、SwiftShader 和 Playwright 也未打包。美术只使用程序网格、Canvas 2D 和浏览器系统字体，未嵌入其他游戏、外部模型或外部图像。

## 检索记录

2026-12-26 UTC，通过 GitHub 仓库搜索逐项查询，每项上限 10 个结果。下表各查询均未返回匹配仓库。此结论限于本次检索。

|ID|搜索词|ID|搜索词|
|---|---|---|---|
|mig29|MiG-29 3d panel|tornado|Tornado IDS 3d panel|
|f5e|F-5E 3d panel|viggen|Viggen 3d panel|
|kf21|KF-21 3d panel|mig25|MiG-25PD 3d panel|
|su15|Su-15TM 3d panel|su24|Su-24M 3d panel|
|yak38|Yak-38 3d panel|su47|Su-47 3d panel|
|f101|F-101B 3d panel|yf23|YF-23 3d panel|

另查 GitHub 仓库 `aircraft hatch detail texture cc0` 和 `aircraft panels gltf cc-by`，均无结果。对公开页面又以 `site:github.com` 限域，查询 `"aircraft" "panel lines" "rivets" textures CC0 gltf art asset`、`"aircraft" "hatch" "3d model" CC-BY decorative cover texture`、`3d texture "airplane" rivets panel seamless free asset`。

|命中页|公开账号|排除原因|
|---|---|---|
|https://github.com/wgw0/afterburner/blob/master/docs/art/AIRCRAFT_PIPELINE.md|wgw0|项目美术流程文档|
|https://github.com/fnplain/substance-painter-mcp/blob/main/docs/REFERENCE.md|fnplain|工具文档|
|https://github.com/Tlinget/Project-Hampden|Tlinget|其他型号|
|https://gist.github.com/Dants0/563458cebb733feefa04afabd403c70d|Dants0|CSS 整机示例|
|https://github.com/Tiddybub/2d-assets|Tiddybub|二维素材索引|
|https://github.com/samdauwe/webgpu-native-examples|samdauwe|绘制示例集合|

上述命中均不满足本批独立适配盖面要求。未取用任何文件，未核实其单项模型授权，未引入相关义务。为避免来源、改作权和匹配问题，保留原机体，自建 12 套装饰。
