# F18 署名与素材台账

本组有两件从 GitHub 许可美术改编的轮廓和六件自行绘制的外观。下列记录可供项目开源名单收录。未改动全站名单，未发布。未导入任何上游程序、贴图、原工程、完整 AC3D 文件或现成游戏拆包。

## 需要单独处理的 GPL v2 素材

### Dornier Do 335

- 原作 Emmanuel Baranger（Helijah）。[作者署名](https://github.com/FGMEMBERS/DO-335/blob/135d343e0aa0ae2c4b6fe1d986d811ef208104b5/README.txt)和 [模型来源](https://github.com/FGMEMBERS/DO-335/blob/135d343e0aa0ae2c4b6fe1d986d811ef208104b5/Models/do335.ac)。
- FGMEMBERS/DO-335，固定提交 `135d343e0aa0ae2c4b6fe1d986d811ef208104b5`，模型文件 Git blob `26a54da01a22100dbff4f71ebce7e04ee7fecc43`。
- [仓库许可 COPYING](https://github.com/FGMEMBERS/DO-335/blob/135d343e0aa0ae2c4b6fe1d986d811ef208104b5/COPYING) 为 GNU GPL 第 2 版。本交付按 GPL-2.0-only 处理。保留原署名、许可、修改日期和可编辑源码，适用下方分发条款。
- 2026-12-26，F18 改编。仅以 fuselage、ailes、aileronG、flapG 的整体外边界形成低分辨率机身与半翼图形。重画座舱附近的曲线，夸大厚度并重设翼尖。保留在 `outlines.mjs` 的 do335 常量中。十字尾翼、玻璃、静态双桨、图案和材质另绘。

### Messerschmitt Me 323

- 原始模型署名依据为 [Detlef Faber 创建美术文件的提交](https://github.com/FGMEMBERS/me323/commit/e9b1ddbd42103ff433bf0aade276b2700ded274e)。[外观文件](https://github.com/FGMEMBERS/me323/blob/eca02064735ae905c889ea656c946f247f95d4a2/Models/me323.ac)。
- FGMEMBERS/me323，固定提交 `eca02064735ae905c889ea656c946f247f95d4a2`，模型文件 Git blob `2805e38c48fe87d6aed48e7b146c39d142cc7c23`。
- [README 的模型授权](https://github.com/FGMEMBERS/me323/blob/eca02064735ae905c889ea656c946f247f95d4a2/README) 明示 GPLv2。按 GPL-2.0-only 处理。保留原署名、许可、修改日期和可编辑源码，适用下方分发条款。
- 2026-12-26，F18 改编。仅取 door.L、aieron.L.007_0 的宽体外边界和 aieron.L.007_1、aieron.L.001、aieron.L.002、aileron.L 的翼面外边界。手绘收尾，放宽机身，重塑弧面。保留在 `outlines.mjs` 的 me323 常量中。舷窗、轮罩、支撑、静态六桨、材质和尾部另绘。

### 交付与再分发

`outlines.mjs` 是实际用于创作和修改的简化轮廓源文件。所有坐标都经过取整、重排、非等比夸张及手绘修改，不保留上游的原始三角网、纹理或实物单位。运行与修改无需上游工程。随包 `COPYING` 是完整 GPL v2 文本，Git blob 为 `60549be514af76c5db0c17ce6bbe01b2f81e2d9e`。

本独立展示包包含两件 GPL v2 改编作品，随附其完整可编辑美术源文件和生成代码。对外分发受 GPL 约束的修改作品时，应保留版权、许可与无担保声明，明确更改和日期，依 GPL v2 提供相应权利与完整对应源码。分发二进制时须满足第 3 条。并入公开版本之前需核对合并作品的许可范围和兼容性，文件分开放置本身不能免除这些义务。可对照 [GPL v2 第 1 至 3 条](https://opensource.org/license/gpl-2.0)。本包不变更 v0 或其他组的许可。

## 六件自绘外观

GitHub 仓库先用下列完整英文名加 `3D`，再以表中的紧凑与连字符编号匹配仓库名，核查 FGMEMBERS 的厂名或编号以及文件名。另检索 `site:github.com "<英文名>" 3d visual model blender gltf obj license` 和 `site:github.com "<紧凑编号>" aircraft AC3D model glb FlightGear`。只认型号吻合、可以核实使用及修改授权、来源清晰的美术文件。搜索结果有限，以下表示本轮没有找到可采用的匹配件。

|自绘对象|进一步查询词|决定|
|---|---|---|
|Blohm Voss BV 222|BV222、BV-222、bv222.ac|编号命中其他项目，未定位可核实许可的同型飞船。|
|Arado Ar 232|Ar232、Ar-232、Arado、Ar232.ac|命中串口、账号等无关项，未找到同型外壳。|
|Horten H VII|HVII、H-VII、Horten、h-vii.ac|[Horten Ho IX](https://github.com/FGMEMBERS/Horten-Ho-IX) 属另一型号，不能替代。|
|Heinkel He 219|He219、He-219、Heinkel、he219.ac|[同名项目](https://github.com/ichiro-nakagawa-me-com/he219) 检查时为空。另有 He 111、177、178、280，均不匹配。|
|Siebel Si 204|Si204、Si-204、Siebel、si204.ac|结果以课程、同名编号为主，未找到同型授权外壳。|
|Junkers Ju 352|Ju352、Ju-352、ju352.ac|短编号结果与该机无关，未找到匹配的可改编模型。|

两件采用项也先查了 Dornier Do 335 3D、Messerschmitt Me 323 3D，再以 Do335 / Do-335、Me323 / Me-323 在 GitHub 命中对应仓库。六件自绘对象的作者栏均为“和平之翼 F18 自绘”，没有第三方模型 URL、提交或许可义务。两件改编和六件自绘共用本包的造型工具与同一展览入口，完整独立包按前述 GPL v2 条件处理。

## 年代和名称核对

选型按 1940–1955 年内出现的德国活塞机，包含试验机。不制作原型复刻或采用真实数据。仅核对名称和年代，未使用以下网站的图、文或模型。

- [Dornier Do 335 · Smithsonian](https://www.si.edu/object/nasm_A19610129000) 和 [Heinkel He 219 · Smithsonian](https://www.si.edu/object/heinkel-he-219-2r4-uhu-eagle-owl%3Anasm_A19600322000)。
- [BV 222 · Above Ten Thousand](https://abovetenthousand.com/en/history/first-flight-of-the-bv-222-wiking-flown-by-helmut-rodig/) 和 [Ar 232 · 航空博物馆名录](https://airmuseums.co.uk/aircraft/arado-ar-232)。
- [Horten H VII](https://de.wikipedia.org/wiki/Horten_H_VII)、[Me 323](https://de.wikipedia.org/wiki/Messerschmitt_Me_323)、[Ju 352](https://de.wikipedia.org/wiki/Junkers_Ju_352) 和 [Si 204 · Wings Aviation](https://www.wings-aviation.ch/16-SAF/2-Aircraft/Siebel-Si-204/Aircraft.htm)。

## 外部依赖

Three.js 由项目提供，核验版为 0.186.1，MIT，© 2010–2026 three.js authors。[项目许可](https://github.com/mrdoob/three.js/blob/r186/LICENSE)。源码包没有重发库文件。Playwright、Pillow、Chromium、Python、Node 仅为验证或预览工具，均未打入 ZIP。
