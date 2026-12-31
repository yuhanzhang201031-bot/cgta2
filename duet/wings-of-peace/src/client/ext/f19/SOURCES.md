# F19 模型来源及许可

核对日期为 2026-12-26。先查 GitHub 仓库和 GitHub 限域索引，再查年代与照片。完整查询词及候选仓库名见 [github-search.json](github-search.json)。命中数仅说明这次检索结果。未下载游戏拆包、仿真逻辑或第三方贴图。

## 模型逐项登记

下表“自制”均指本次 F19 在项目内新写的静态外壳、涂层与装饰，作者标记为 F19 美术制作。外部模型作者、固定提交、模型 URL、第三方许可证及其附加条件对自制项均不适用。未对用户原项目设定或变更许可。

|展品|GitHub 主查询和补查|检索结论与处理|
|---|---|---|
|霍克 III|Curtiss Hawk III、Hawk-III aircraft、BF2C aircraft|未确认有可独立使用的授权外观，双翼机体自制。|
|伽马 2E|Northrop Gamma、Gamma-2E aircraft|未找到可核实许可的同型网格，翼面、座舱和轮罩自制。|
|马丁 139WC|Martin B-10、Martin 139WC|前者返回人名和工程名等无关项目，后者未匹配，机体及分段窗罩自制。|
|萨伏亚 S.72|Savoia S.72、Savoia Marchetti SM72、S72 FlightGear、Savoia-Marchetti|只见其他型号 SM.79 等，无可直接采用的 S.72，美术外壳自制。|
|三菱 A5M|Mitsubishi A5M、A5M aircraft、A5M FlightGear|未找到符合来源要求的同型外观，机体与银红表面自制。|
|三菱 G3M|Mitsubishi G3M、G3M aircraft、G3M FlightGear|未找到可核验许可的同型外观，双尾轮廓和斑纹自制。|
|中岛 E8N|Nakajima E8N、E8N aircraft、E8N FlightGear|未找到可核实的同型外观，浮筒、机体和两层翼面自制。|
|三菱 Ki-15-I|Mitsubishi Ki-15、Ki15 aircraft、Ki-15 flightgear|最后的别名检索找到下述模型。选用两块轮罩外皮，其余外观与远景简化体自制。|

## Ki-15 第三方外皮

- 原模型仓库及可核实的提交者为 [riktov / Ki-15](https://github.com/riktov/Ki-15)。[README](https://github.com/riktov/Ki-15/blob/42caffaac3cd045fea5e61343022393b7c0ca5d7/README.md) 标明 FlightGear 机型。这里直接采用作者公开仓库中的可编辑 AC3D 美术片段，未使用游戏拆包。按公开账号署名，无另行确认的作者实名。
- 固定提交为 [42caffaac3cd045fea5e61343022393b7c0ca5d7](https://github.com/riktov/Ki-15/commit/42caffaac3cd045fea5e61343022393b7c0ca5d7)。源文件 [Models/Ki-15.ac](https://github.com/riktov/Ki-15/blob/42caffaac3cd045fea5e61343022393b7c0ca5d7/Models/Ki-15.ac) 的 Git blob 是 `c5f735ba21d7c7360c6ea303d196babef522d1ae`。
- 仓库 [LICENSE](https://github.com/riktov/Ki-15/blob/42caffaac3cd045fea5e61343022393b7c0ca5d7/LICENSE) 是 GNU GPL v3，全本附在 [COPYING](COPYING) 中，Git blob 为 `f288702d2fa16d3cdf0035b15a9fcbc552cd88e7`。按 GPL-3.0-only 保守处理，未假定允许更高版本。未见所取两个对象的单独排除说明。
- 2026-12-26 改作。仅从 AC3D 中选取 `spat-top.L` 和 `spat.L` 两个外表面对象，保留其可编辑点面文本于 [ki15-panels.js](ki15-panels.js)。原始材质引用行留在源文本中，解析器不读贴图、不加载外部文件。重新配色、改变比例并镜像，用作小型展品的近景左右轮罩。其余三维数据未移入。生成步骤见 `panels()` 和 `models.js` 中的 `ki15` 分支。没有额外编译步骤。
- 本改作所涉 GPL 材料按 GPLv3 提供，不提供担保。分发时保留原许可、声明、作者与修改日期，按相同许可提供受覆盖的完整改作及对应源代码。若分发经过转换或编译的形式，还须符合第 6 条提供对应源代码的要求。将该部分与其他代码合并发行之前，须审核组合范围和许可兼容性。拆成文件本身不能决定许可边界。详见附带的 GPL 第 4–6 条和 [GNU 项目许可全文](https://gcc.gnu.org/onlinedocs/libstdc%2B%2B/manual/appendix_gpl.html)。此包只供独立审阅，未完成全项目对外发行许可评估。

## 年代及造型参考

以下仅用于核对机型、年代与总体视觉印象。没有嵌入或描摹照片、扫描图或第三方图案。标记用几何图形重画，涂色和展品编号不作为精确史料。所列链接与上述三维模型授权分开。

- 霍克 III 使用 [NH 77969 历史影像目录](https://www.history.navy.mil/our-collections/photography/numerical-list-of-images/nhhc-series/nh-series/NH-77000/NH-77969.html) 和 [空军博物馆复制机照片](https://www.airhistory.net/photo/261391/IV-I) 核对年代与总体印象。
- 伽马 2E 参考 [AirHistory 的中国机照片](https://www.airhistory.net/photo/137945/23) 与 [年代记录](https://www.ifo-ww2.com/pages/maquettes/chine/northrop/northrop-gamma-2e.html)。
- 马丁 139WC 参考 [1930 年代历史照片](https://commons.wikimedia.org/wiki/File:Martin_139WC_(B-10)_No_1403.jpg) 和 [139WC 型号与交付年份](https://en.wikipedia.org/wiki/Martin_B-10)。
- 萨伏亚 S.72 参考 [1937 年中国航空器回顾](https://history.ifeng.com/c/8UVqQ5IZk83) 和 [历史照片](https://www.ww2incolor.com/gallery/chinese-forces/43042/chinese-savoia-marchetti-bombers)。
- A5M 参考 [型号年代资料](https://naval-encyclopedia.com/naval-aviation/ww2/japan/mitsubishi-a5m.php)。
- G3M 参考 [1937 年影像目录](https://www.history.navy.mil/our-collections/photography/numerical-list-of-images/nhhc-series/nh-series/NH-77000/NH-77865.html)。
- E8N 参考 [历史图片集](https://arawasi-wildeagles.blogspot.com/2015/04/nakajima-e8n-dave-imperial-japanese-navy.html) 与 [影像索引](https://www.history.navy.mil/our-collections/photography/numerical-list-of-images/nhhc-series/nh-series/NH-82000/NH-82450.html)。
- Ki-15-I 参考 [型号和年份](https://en.wikipedia.org/wiki/Mitsubishi_Ki-15) 与 [史密森航空历史文章](https://www.smithsonianmag.com/air-space-magazine/japanese-lindberghs-180975338/)。民用报道仅帮助辨识该系列的总体轮廓，未照搬宣传涂装。
