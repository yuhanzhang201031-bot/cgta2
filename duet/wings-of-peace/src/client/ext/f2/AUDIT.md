# F2　｜　v0 只读查重

唯一基准为 Wings-of-Peace-Merged-Source.zip。复用了电脑中与指定 Library 项逐字节摘要一致、带相同 ID 和版本属性的本地副本。直接读取 ZIP 索引与相关美术文本，未展开项目，未运行其中代码。

| 核对项 | 结果 |
|---|---|
| Library | libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245 |
| 文件 ID（委派指定） | file_00000000a7c09211ba12b1843fbc60a1 |
| version 属性 | 0 |
| 文件大小 | 21,972,211 字节 |
| SHA-256 | 106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990 |
| 成员计数 | 974 文件、44 目录 |

## 检查范围

查阅所有文件名和 82 份外观相关文本、名录及展品页。对 ID 和别名检索大小写、空格、连字符、下划线与简繁写法，区分十六进制颜色、键名、说明文字、相近的展品和真正的独立几何入口。未展开地图、服务器或武器逻辑。ZIP 内未发现单列的 GLB、glTF、FBX、OBJ、DAE、PLY、STL、AC、Blend 等网格文件。也核对了现有程序化外形定义及内嵌展品页，不依赖文件扩展名作出结论。

| 新展品 | 检索标识（含相关旧名） | 排除的误匹配及相近项 |
|---|---|---|
| 强-5 | q5 / Q-5 / A-5 / 强五 / 強-5 / Qiang-5 / Nanchang / Fantan | “南昌”指 101 舰照片；a5 另有教程键和颜色值。mig19 是单独的 MiG-19S 外观，没有映射为强-5。 |
| 歼轰-7 | jh7 / JH-7A / 歼轰七 / 殲轟-7 / 飞豹 / 飛豹 / Flying Leopard / FBC-1 / Flounder | 未检出对应外观。现有 tornado、su24、j16 的名称和轮廓入口都不同。 |
| 枭龙 | jf17 / JF-17 / FC-1 / 梟龍 / Xiaolong / Thunder / Super 7 / 超七 | tm-thunder 是雷鸟风格涂层，Chengdu 的相关条目指另一机型。没有从 mig21、j10c、f16c 派生或重新着色。 |

用于复查的锚点包括下列文件。

- src/client/formalAirLooks.ts 第 9–22 行、flightRoster.ts 第 37–94 行、heritageCatalog.ts、heavyCatalog.ts 和 restoredJets.ts 的外观标识。
- src/client/render/models_air.ts 第 294–410 行的外形标识，heritageArt.ts、airStudyMesh.ts、galleryCabinSpecs.ts 与 airframeSkin.ts 的外观引用。
- src/client/ext/coldwar/specs.js 第 69、183 行及 shape.js，src/client/ext/newjets/specs.js 第 39、59、119 行以及 world、ussr、us 系列与 studies.js。
- src/client/render/photos.ts 第 63–66 行和 register.ts 第 39 行指向南昌舰。src/shared/liveries.ts 第 31 行及 src/client/lang/zh.ts 第 174–175 行说明 tm-thunder 的用途。shared 只核对名称或外观 ID。
- public/exhibits 下的 8 份页面和 licenses/OPEN-SOURCE-MODELS.json。内嵌长编码块不当作型号文本。

结论为三款均未检出完整对应外观，新增 3，因重复跳过 0。排除清单中的 E7 五款及 A/E 分组任务不在本组范围内。查重限于指定 v0 与已知排除列表，无法证明其他未并入的私有分支或无名二进制中绝无相关造型。

