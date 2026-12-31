# E7 取材、许可与范围核对

2026-12-26 检索。5 件展品均为 E7 为《和平之翼》本次制作的原创静态外观习作。外形与配色为美术近似。机徽、编号、蒙皮接缝、遮罩、玻璃和磨损在本目录绘制，无外部贴图、字体文件或网格。没有提取其他游戏文件。未为项目原件另订许可。本包没有新增第三方模型的署名或开放源码义务。

## 基线

唯一输入为用户交付的 Wings-of-Peace-Merged-Source.zip，v0，21,972,211 字节。SHA-256 为 106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990。ZIP 共 1,018 项，CRC 验证通过，未见重名、绝对路径或上级路径。只对接入所需页面与配置创建验证副本。保留用户原件和模型。

| 仅用于清点的 v0 外观表 | 苏联相关条目或结果 |
|---|---|
| public/exhibits/archive.html | j5、mig15bis、f104c、britannia、me262、f4c 六张卡，无这 5 架 |
| src/client/heritageCatalog.ts | meteorf8、mirage3c |
| src/client/ext/newjets/studies.js | 含 mig15bis、mig15uti、mig17f，另汇入下列各批 |
| newjets/ussr.js | mig19s、su7b、su9fishpot、yak15、mig9 |
| newjets/ussr21.js | yak23、il28、su15tm、mig23ml、mig25p |
| newjets/ussr22.js | la15、yak17、yak38、tu16、su17m4 |
| newjets/profiles24.js | yak30、tu128、la176、ye152a、tu22b |
| newjets/profiles25.js | yak19、yak25p47、la168、i350、su11c |
| ext/coldwar/specs.js | 30 架目录归 E9。含 mig15、mig17、mig19、mig23、mig27、mig25、su7、su9、su15、su17、su24、yak38、tu128、mig144、su47 |
| 其他外观范围 | newjets/specs.js、heavyCatalog.ts 和 render/models_air.ts 的外形名录均未识别本组 5 架 |

清点范围限于客户端外观和静态图鉴，不能据此断言所有外部版本均无此类机型。避开全部战后喷气机。没有同型原件可替换，故新增的 5 个局部 ID 仅供展览，不写入可驾驶名册。以 v0 的 render/su35CanopyArt.ts 作为玻璃分色、密封层和近远景的目视方向，以 ext/newjets/buildJet.js 中机头 +Z、上方 +Y、横向 X、机身中点为原点的约定作为摆放依据。

## GitHub 检索与弃用原因

先用 GitHub 仓库检索以下短语，再扩大到姓氏、机名、FGMEMBERS 组织，并补充限定 site:github.com 的模型检索。查阅候选仓库目录、署名栏和许可文件。未下载候选网格或材质。候选列所述许可义务不代表本补丁引入了该许可。

| 展品与检索词 | 候选、作者及许可 | 决定 |
|---|---|---|
| I-16，"Polikarpov I-16" 3D model，Polikarpov，Polikarpov in:name org:FGMEMBERS | [krzysk1/i16](https://github.com/krzysk1/i16) 的 [README](https://github.com/krzysk1/i16/blob/master/README.md) 署名 Emmanuel Baranger，Krzysztof Kaniewski 转制。仓库 [LICENSE](https://github.com/krzysk1/i16/blob/master/LICENSE) 载 GPL v2 文本 | 为 Aerofly 转制的 TMB/TTX 文件，不能直接作为 E7 可编辑源。未导入 |
| I-16，上游检索 | [FGMEMBERS/Polikarpov-I16](https://github.com/FGMEMBERS/Polikarpov-I16) 的 [README.txt](https://github.com/FGMEMBERS/Polikarpov-I16/blob/master/README.txt) 署名 Emmanuel Baranger，[COPYING](https://github.com/FGMEMBERS/Polikarpov-I16/blob/master/COPYING) 载 GPL v2 文本 | 包含 AC3D 资产和外部贴图，非现成的隔离双 LOD 外观。转换后仍需分离、校验对应源与逐项权属。选择自绘。两个 GPL 候选如另行采用，应保留版权与许可文本、标明修改及日期，并按适用条款提供对应源码和同许可再分发 |
| Yak-3，"Yakovlev Yak-3" 3D model，yak-3 org:FGMEMBERS | [FGMEMBERS/yak3](https://github.com/FGMEMBERS/yak3) 的 [作者栏](https://github.com/FGMEMBERS/yak3/blob/master/yak3-set.xml) 为 Detlef Faber | 查阅时根目录与 Models 目录未见明确覆盖网格和贴图的许可与附加义务，未使用 |
| Po-2，"Polikarpov Po-2" 3D model，Po-2 aircraft，Po-2 org:FGMEMBERS | [检索](https://github.com/search?q=Polikarpov+Po-2+3D+model&type=repositories)未取得可核准候选。作者、许可、附加义务无适用条目 | 自绘双翼、串列风挡、可见线条和蒙布 |
| MiG-3，"MiG-3" aircraft 3D model，MiG-3 aircraft，MiG-3 org:FGMEMBERS | [检索](https://github.com/search?q=MiG-3+aircraft+3D+model&type=repositories)命中相似名称的 MiG-31，未取得同型可核准候选。作者、许可、附加义务无适用条目 | 自绘长鼻和冬季风格飘带 |
| La-7，"Lavochkin La-7" 3D model，la-7 org:FGMEMBERS | [检索](https://github.com/search?q=Lavochkin+La-7+3D+model&type=repositories)未取得可核准候选。作者、许可、附加义务无适用条目 | 自绘收口轮廓、双金属箍和灰绿拼色 |

## 只作外观参照的页面

以下页面用于查看外形和色调。未嵌入、临摹贴图或再分发任何照片、页面或模型，网页内容权利归各自作者或馆方。

- Po-2 的[贝尔格莱德航空博物馆](https://www.muzejvazduhoplovstva.mod.gov.rs/eng/271/polikarpov-po-2-271)与[中央空军博物馆](https://cmvvs.ru/mnogotselevoj-biplan-po-2-u-2---boevoj-kukuruznik.html)。
- I-16 的[飞行遗产馆展机照片，Targeta](https://www.targeta.co.uk/paine_field_flying_heritage.htm)。
- MiG-3 的[馆藏页](https://www.militaryaviationmuseum.org/aircraft/mikoyan-gurevich-mig-3/)与[修复展机外观](https://aviabuild.ru/projects/letayushchie-mashiny/mig-3/)。
- Yak-3 的[法国航空航天博物馆](https://www.museeairespace.fr/aller-plus-haut/collections/yakovlev-yak-3/)。
- La-7 的[布拉格克贝利航空博物馆照片，Targeta](https://www.targeta.co.uk/kbely.htm)。

## 既有技术依赖

使用 v0 已声明的 [Three.js](https://github.com/mrdoob/three.js) 与同包 OrbitControls，隔离测试使用 0.186.1。Three.js authors，MIT。发行含该依赖副本的构建时须保留版权与许可声明，随附本机包中的 THREE-LICENSE.txt。未打包库文件、浏览器或构建产物。
