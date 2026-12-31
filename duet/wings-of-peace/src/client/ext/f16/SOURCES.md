# F16 素材出处与许可

这 8 项均改编自 GitHub 上发布的 FlightGear 民用机型 AC3D 美术源文件。没有解包商业游戏。没有将模拟器脚本、运行参数、系统、仪表、驾驶员、声音、外部贴图或其他项目源码放进交付件。每份源网格按提交锁定，原字节保存在 originals/。provenance.json 记录了上游路径、提交、Git blob 与许可文件的 blob。

**本组修改日期为 2026-12-26。** 下列项目的生成物都作了坐标归一化、静态外观筛选、三角化、重新分配 UV、程序绘制颜色与标志、重算法线和近远两级处理。交付的近、远 GLB 均有内嵌材质。原始 AC 仅作美术源存档，保留未使用的原贴图文件名。重建使用本组绘制的纹理，无需原贴图。

## 使用边界

前七个仓库的 COPYING 是同一份 GNU GPL 第 2 版，按该版提供本次改编。Electra 的 AUTHORS 明示 GPL 第 2 版或更新版本，本组合用第 2 版。无担保。源码包附 COPYING、Electra 原声明、未更改的美术输入、完整构建脚本和预览代码。对外再分发改编作品时须保留署名、版权及无担保声明，保留修改说明和日期，遵循相应 GPL 条款，随附许可与完整对应源码或采取条款允许的对应源码提供方式。逐项列出的“同许可”均指这组义务。不要把候选外观作为无条件闭源素材合并发布。发行前须复核目标项目与分发方式的兼容性。此处未对商标或特定历史标识另作授权。

本组绘图使用本机 DejaVu Sans Bold 生成字形像素，未捆绑字体文件。验证工具、Three.js 与浏览器均未随包分发。以下历史资料仅用于辨认外观与年代，没有取用其中的图片或模型。

## 1　Ryan NYP · 1927

- 在 GitHub 搜索 `org:FGMEMBERS Ryan`，选择 [FGMEMBERS/Ryan-SoSL 的 Models/ryan-sosl.ac](https://github.com/FGMEMBERS/Ryan-SoSL/blob/56232896a54bb4c80a9ad908547757122573e32e/Models/ryan-sosl.ac)。
- 上游固定提交为 `56232896a54bb4c80a9ad908547757122573e32e`。[署名来源](https://github.com/FGMEMBERS/Ryan-SoSL/blob/56232896a54bb4c80a9ad908547757122573e32e/README.txt)列出的作者为 Emmanuel BARANGER（Helijah）。
- [许可文件](https://github.com/FGMEMBERS/Ryan-SoSL/blob/56232896a54bb4c80a9ad908547757122573e32e/COPYING)为 GPL v2。再分发时执行上文同许可、署名、修改日期、保留声明与源码义务。
- 本次处理包括机鼻金属纹、长翼编号、侧窗、装饰辐条及轮毂。原说明另列 Laurent HAYVEL 为原纹理作者，本组没有引用其贴图。[年代与外观参考](https://postalmuseum.si.edu/object/nasm_A19280021000)。

## 2　Dornier Do X · 1929

- 在 GitHub 搜索 `org:FGMEMBERS Do-X`，选择 [FGMEMBERS/DO-X 的 Models/dox.ac](https://github.com/FGMEMBERS/DO-X/blob/51c7fd14f19a5c6ce1dab55c16ca767487ebe174/Models/dox.ac)。
- 上游固定提交为 `51c7fd14f19a5c6ce1dab55c16ca767487ebe174`。[署名来源](https://github.com/FGMEMBERS/DO-X/blob/51c7fd14f19a5c6ce1dab55c16ca767487ebe174/README.txt)列出的作者为 Emmanuel BARANGER（Helijah）。
- [许可文件](https://github.com/FGMEMBERS/DO-X/blob/51c7fd14f19a5c6ce1dab55c16ca767487ebe174/COPYING)为 GPL v2。再分发时执行上文同许可、署名、修改日期、保留声明与源码义务。
- 本次处理包括重新绘制深蓝水线和舷侧标识，补六组仅有外观的舱体与静止桨影。原说明另列 Marc KRAUS 制作内饰、仪表及涂装，本组均未取用。[年代与外观参考](https://www.smithsonianmag.com/air-space-magazine/xxl-180973579/)。

## 3　Handley Page H.P.42 · 1930

- 在 GitHub 搜索 `org:FGMEMBERS hp-42`，选择 [FGMEMBERS/HP-42 的 Models/hp42.ac](https://github.com/FGMEMBERS/HP-42/blob/b341946e4f91a3350428fd0ac9ea2f411cb4cf64/Models/hp42.ac)。
- 上游固定提交为 `b341946e4f91a3350428fd0ac9ea2f411cb4cf64`。[署名来源](https://github.com/FGMEMBERS/HP-42/blob/b341946e4f91a3350428fd0ac9ea2f411cb4cf64/README.txt)列出的作者为 Emmanuel BARANGER（Helijah）。
- [许可文件](https://github.com/FGMEMBERS/HP-42/blob/b341946e4f91a3350428fd0ac9ea2f411cb4cf64/COPYING)为 GPL v2。再分发时执行上文同许可、署名、修改日期、保留声明与源码义务。
- 本次处理包括双层主翼、双层尾翼和多立柱，改画奶油色外观和翼面编号。上游 README 小标题误写 H.P.41，采用[上游展示名](https://github.com/FGMEMBERS/HP-42/blob/b341946e4f91a3350428fd0ac9ea2f411cb4cf64/hp42-set.xml)、仓库名与 hp42.ac 三者一致的 H.P.42。[年代与外观参考](https://www.stalbansmuseums.org.uk/sites/default/files/attachments/handleypagelp.pdf#page=10)。

## 4　Macchi M.C.72 · 1931

- 在 GitHub 搜索 `MC72 Macchi`，选择 [FGMEMBERS/Macchi-Castoldi-MC72 的 Models/mc72.ac](https://github.com/FGMEMBERS/Macchi-Castoldi-MC72/blob/44f32304047ca939848bb2bea0f8caaf82dd52cf/Models/mc72.ac)。
- 上游固定提交为 `44f32304047ca939848bb2bea0f8caaf82dd52cf`。[署名来源](https://github.com/FGMEMBERS/Macchi-Castoldi-MC72/blob/44f32304047ca939848bb2bea0f8caaf82dd52cf/README.txt)列出的作者为 Emmanuel BARANGER（Helijah）。
- [许可文件](https://github.com/FGMEMBERS/Macchi-Castoldi-MC72/blob/44f32304047ca939848bb2bea0f8caaf82dd52cf/COPYING)为 GPL v2。再分发时执行上文同许可、署名、修改日期、保留声明与源码义务。
- 本次处理包括浮筒和双层静止桨的配色，重画红色外壳、金铜分区与尾部三色。原说明另列 Vespasiano 的涂装，本组未使用。[年代与外观参考](https://www.aeronautica.difesa.it/2022/12/22/macchi-mc72/)。

## 5　Gee Bee R-1 · 1932

- 在 GitHub 搜索 `org:FGMEMBERS gee`，选择 [FGMEMBERS/Gee-Bee 的 Models/geebee.ac](https://github.com/FGMEMBERS/Gee-Bee/blob/75c89a5f4ca36d958606eb44e5782e1b50dc7c1f/Models/geebee.ac)。
- 上游固定提交为 `75c89a5f4ca36d958606eb44e5782e1b50dc7c1f`。[署名来源](https://github.com/FGMEMBERS/Gee-Bee/blob/75c89a5f4ca36d958606eb44e5782e1b50dc7c1f/README.txt)列出的作者为 Emmanuel BARANGER（Helijah）。
- [许可文件](https://github.com/FGMEMBERS/Gee-Bee/blob/75c89a5f4ca36d958606eb44e5782e1b50dc7c1f/COPYING)为 GPL v2。再分发时执行上文同许可、署名、修改日期、保留声明与源码义务。
- 本次处理包括[原说明](https://github.com/FGMEMBERS/Gee-Bee/blob/75c89a5f4ca36d958606eb44e5782e1b50dc7c1f/geebee-set.xml)将外形署名给 Emmanuel Baranger。以通用 Gee Bee 桶形竞速机壳作 R-1 展示性改编，加入红白弧边和 11 号。上游没有标明 R-1 子型，不能据此鉴定 R-1 与 R-2 的所有差异。[年代与外观参考](https://sandiegoairandspace.org/collection/item/gee-bee-r-1)。

## 6　Beechcraft Model 17 Staggerwing · 1932

- 在 GitHub 搜索 `Staggerwing`，选择 [FGMEMBERS/Beechcraft-Staggerwing 的 Models/model17.ac](https://github.com/FGMEMBERS/Beechcraft-Staggerwing/blob/ecbee042e95846ba17a5b3b4d365317e9d804243/Models/model17.ac)。
- 上游固定提交为 `ecbee042e95846ba17a5b3b4d365317e9d804243`。[署名来源](https://github.com/FGMEMBERS/Beechcraft-Staggerwing/blob/ecbee042e95846ba17a5b3b4d365317e9d804243/README.txt)列出的作者为 Emmanuel BARANGER（Helijah）。
- [许可文件](https://github.com/FGMEMBERS/Beechcraft-Staggerwing/blob/ecbee042e95846ba17a5b3b4d365317e9d804243/COPYING)为 GPL v2。再分发时执行上文同许可、署名、修改日期、保留声明与源码义务。
- 本次处理包括上下错位双翼，重画孔雀绿、金色细条及轮毂。标注 Model 17 系列的起始年代，不声称为首架原型。[年代与外观参考](https://www.si.edu/object/nasm_A19810023000)。

## 7　de Havilland DH.88 Comet · 1934

- 在 GitHub 搜索 `org:FGMEMBERS DH-88`，选择 [FGMEMBERS/DH-88 的 Models/dh88.ac](https://github.com/FGMEMBERS/DH-88/blob/ae1b9f178e8cee485d9da109d7537eabe586df78/Models/dh88.ac)。
- 上游固定提交为 `ae1b9f178e8cee485d9da109d7537eabe586df78`。[署名来源](https://github.com/FGMEMBERS/DH-88/blob/ae1b9f178e8cee485d9da109d7537eabe586df78/README.txt)列出的作者为 Emmanuel BARANGER（Helijah）。
- [许可文件](https://github.com/FGMEMBERS/DH-88/blob/ae1b9f178e8cee485d9da109d7537eabe586df78/COPYING)为 GPL v2。再分发时执行上文同许可、署名、修改日期、保留声明与源码义务。
- 本次处理包括双短舱与窄机身，重画红色漆面、浅色注册号和圆形数字。上游说明所列鼻灯照片及外部图片均未取用。[年代与外观参考](https://www.dehavillandmuseum.co.uk/dh88-comet-racer/)。

## 8　Lockheed Model 10 Electra · 1934

- 在 GitHub 搜索 `org:FGMEMBERS Electra`，选择 [FGMEMBERS/Lockheed-Model10 的 Models/Electra10.ac](https://github.com/FGMEMBERS/Lockheed-Model10/blob/b192ab8c7ad237d9ee5d65dd5cdd02b35d90a055/Models/Electra10.ac)。
- 上游固定提交为 `b192ab8c7ad237d9ee5d65dd5cdd02b35d90a055`。[署名来源](https://github.com/FGMEMBERS/Lockheed-Model10/blob/b192ab8c7ad237d9ee5d65dd5cdd02b35d90a055/AUTHORS)列出的版权人有Curtis L. Olson、Tatshuhiro Nishioka、Syd Adams、Emilian Huminiuc、Vivian Meazza、Peter Brendt、Israel Hernandez。
- [许可文件](https://github.com/FGMEMBERS/Lockheed-Model10/blob/b192ab8c7ad237d9ee5d65dd5cdd02b35d90a055/COPYING)为 GPL v2，AUTHORS 另有“或更新版本”声明。再分发时执行上文同许可、署名、修改日期、保留声明与源码义务。
- 本次处理包括银蓝色双垂尾、红色识别条、装饰桨片和轮毂。按系列展示，不限定后缀。原版权人及声明完整保留于 originals/Electra-AUTHORS。[年代与外观参考](https://www.museumofflight.org/Exhibits-and-Events/Aircraft/lockheed-model-10-e-electra)。

## 选择记录

另外检索过 `"Boeing 314" model` 和 `Boeing314`。[候选说明](https://github.com/FGMEMBERS/Boeing314/blob/7aeaa4f6908a41461af3c8bae295247d88e4f50b/Models/ReadmeClipper.txt)对应 1941 年的 314A，故未采用。MC.72 和 Gee Bee 选择可直接编辑的上游 AC 网格，未复用其他转换版。8 架各有独立的授权几何来源，没有用涂装替代新机型。
