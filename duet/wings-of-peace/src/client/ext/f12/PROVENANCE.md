# F12 素材出处与许可记录

## 实际使用

| 内容 | 制作者 | 来源 | 许可与附加义务 |
|---|---|---|---|
| 图-95，f12-tu95 | 和平之翼 F12 本次原创 | shells.js 的 bear、silverBody、rosette 等 | 没有第三方网格、像素、代码或标识图档。无第三方素材许可附加项 |
| 火神，f12-vulcan | 和平之翼 F12 本次原创 | shells.js 的 delta、field、swatch 等 | 轮廓、纹样、图形装饰均在本目录生成。无第三方素材许可附加项 |
| 展示页与测试 | 和平之翼 F12 本次原创 | index.html、viewer.js、verify.cjs | 使用系统字体、浏览器原生 API 与自写着色器。无外部依赖随包分发 |
| 图-160 对应项 | v0 中的原有 swan | 只读核对，跳过 | 无搬运，无改名，无再许可 |

原创部分没有外部下载 URL 或上游提交。以上为项目内来源清单，不替项目指定公开发行许可证。没有复用游戏拆包、模拟器模型、外部贴图或装配数据。

## GitHub 筛选

先核对 v0，再搜索美术素材。GitHub 仓库检索词包括 `"Tu-95" "3D"`、`"Tupolev" "model"`、`"Avro Vulcan" "model"`、`"Avro Vulcan" "3D"`、`"Tu-95" "low poly"`、`"Avro Vulcan" "blender"`、`"Tu-95"`、`"Avro Vulcan"`、`"Avro-698"`、`"Tu95" Blender`、`"Avro Vulcan" glTF`。文件索引检索词为 `"tu95.glb"`、`"tu-95.gltf"`、`"Tu-95.obj"`、`"AvroVulcan.glb"`、`"Avro Vulcan.blend"`、`"AvroVulcan.obj"`。另以 site:github.com 配合机型全称、low poly、obj、glb、Blender、CC0、CC-BY 交叉查找。以下为筛选到的候选和重要误命中。链接固定到检索到的提交，仅作来源核查。作者仅按公开署名记录，仓库名不代表已确认模型版权。未下载这些模型、工程或相关程序。

| 候选与固定提交 | 作者／署名 | 仓库或素材许可 | 排除理由及附加义务索引 |
|---|---|---|---|
| [FGMEMBERS/TU-95](https://github.com/FGMEMBERS/TU-95/tree/e8a7e6d1282ae591def2657e5aae9b90ba014f82) | Emmanuel Baranger / Helijah | GPL-2.0 | FlightGear 整机包，未确认有可独立采用的纯装饰外壳。G |
| [HerbyW/Tu-95MR](https://github.com/HerbyW/Tu-95MR/tree/5bcfa338203348b4347b98c6dd61191d43ff7d3a) | Herbert Wagner，基于 Emmanuel Baranger，另列 Firefly、Eagel | GPL-2.0 | MR 模拟器变体，含不同文件的分项署名。G |
| [JMaverick16/Tu-95MR](https://github.com/JMaverick16/Tu-95MR/tree/210a14d5351cfc629e74d7617d5cef08f07de6d8) | 上项分支，原作者署名同上 | GPL-2.0 | 相同来源与范围。G |
| [WilJms/airwing 的 TU95 条目](https://github.com/WilJms/airwing/blob/a85aaa8fc9a7143122a5f06e180ff9d5ff945d13/CREDITS.md) | Emmanuel Baranger，N-SCOT 更新，WilJms 项目转换 | 条目标注 GPL-2.0，来自 FGAddon r20705 | 其 GLB 仍为带分层活动节点的模拟器衍生模型。未确认有只含静态外皮、去除内部与功能细节的版本，未下载转换包。G |
| [FGMEMBERS/AvroVulcanB2](https://github.com/FGMEMBERS/AvroVulcanB2/tree/3064c65f0997be9cd057c269d117eda0dfb72610) | FGUK Hangar，基础外形署名 Jonathan Harris，重涂 Jon Stockill | GPL-2.0 | README 描述多构型模拟器整机及本任务排除的附件，未核实独立无附件外壳。G |
| [harrisbasra/tu95-bear](https://github.com/harrisbasra/tu95-bear/tree/55460f15164731e23780c217682ef301f0b4f819) | harrisbasra 项目 | 仓库标注 MIT | 完整游戏，未确认静态外壳的独立作者和许可，不从中提取。M |
| [memoonch/TU-95](https://github.com/memoonch/TU-95/tree/1f9a9e85fb79beb5f71d1bd7fc87cd07045dcf8c) 与 [tolzmwil/tu95](https://github.com/tolzmwil/tu95/tree/24acf9dce976ec102a46a632bf124fc76b5601f4) | 两个仓库所有者分别为 memoonch、tolzmwil，未核实原始美术作者 | 未核实可复用的外观许可 | SWF 或相关工作区，直接排除，无引入义务 |
| [zoenolan/Avro698](https://github.com/zoenolan/Avro698/tree/21c863f89323d9b4c8c22877de353f987fe8ddd2) | zoenolan 项目 | 页面说明存在多种表述，未据此采用 | 名称误命中，系软件兼容库，非美术模型 |

上述候选没有进入源码或对照图。模型检索只判断能否在任务边界内确认可用的静态外壳，不是对整个 GitHub 或某份许可证的否定结论。两款均改用原创外形。

- G 表示 [GNU GPL v2 第 1 至 3 条](https://opensource.org/license/gpl-2-0)。若分发相关衍生品，须保留版权、许可与免责说明，标明修改及日期，对适用衍生作品遵守相同许可，并按分发形式提供相应源码或合规的提供方式。
- M 表示 [MIT](https://opensource.org/license/mit)。复制或分发实质部分须保留版权与许可声明。
- 独立复测仅临时使用 [three.js 0.180.0](https://github.com/mrdoob/three.js/tree/0af9729d0c143a86a1d725d6e2c3ad83301f3f34)，© 2010–2025 three.js authors，[MIT 条文](https://github.com/mrdoob/three.js/blob/0af9729d0c143a86a1d725d6e2c3ad83301f3f34/LICENSE)，义务 M。按 npm 0.180.0 的 SHA-512 完整性字段校验过测试依赖。没有把引擎源码、二进制或依赖缓存装入交付包。默认预览不需要 Three.js。

