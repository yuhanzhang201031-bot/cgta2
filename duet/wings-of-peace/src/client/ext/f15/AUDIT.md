# F15 · v0 外观查重

唯一基线为 `Wings-of-Peace-Merged-Source.zip`，版本 0。核对已有本机只读副本的 Library 扩展属性及完整文件 SHA-256，直接从 ZIP 读取。未解压或启动原项目。以下为指定基线的查重记录。

| 项目 | 识别信息 |
|---|---|
| Library ID | libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245 |
| 指定 file ID | file_00000000a7c09211ba12b1843fbc60a1 |
| SHA-256 | 106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990 |
| 大小 | 21,972,211 字节 |
| ZIP 中央目录 | 974 个文件，44 个目录 |

## 方法与边界

先检查全部路径。没有发现以候选型号命名的文件，也没有独立的 GLB、glTF 或 OBJ 文件。再在 63 个相关目录表、外观代码、场景飞机和静态展品文件中核对型号串。对英文统一大小写、去重音并将标点和间距归一，对中文核对常见音译。涉及混合载具定义的文件只抽取字符串查名，未运行其中代码。抽查造型来源的构建函数、几何名称与目录映射，另检索 biplane、triplane、seaplane、floatplane、glider、monocoque、flying boat 及中译。

外观入口包含 `flightRoster.ts`、`formalAirLooks.ts`、`restoredJets.ts`、`heritageCatalog.ts`、`heavyCatalog.ts`，以及 render、ext/coldwar、ext/newjets、public/exhibits、dev/scenery-counter 下的模型或清单。历史展览目录包含 Meteor F.8、Mirage IIIC 等，旧展品有 Britannia、J-5、Me 262 等。另检查 Heron 螺旋桨运输机、Tern 等现有造型标识和场景机相关定义。见 [63 项路径表](inventory.txt)。

| F15 标识 | 候选名和检索别名节选 | 对比的独立造型 | v0 完整对应 |
|---|---|---|---|
| f15-fabre | Fabre Hydravion、Le Canard、Hydro-aéroplane、法布尔 | 鸭式前翼组、后主翼、露空双桁架和三浮筒 | 未找到 |
| f15-deperdussin | Deperdussin Monocoque、德佩尔杜森、德佩迪、德佩杜桑 | 圆机首、收尖木壳、上部拉索架、大轮 | 未找到 |
| f15-benoist | Benoist XIV、Type XIV、贝诺伊斯特、贝努瓦 | 翼端浮筒、并排双舱、浅木船身与长尾 | 未找到 |
| f15-junkers | Junkers F 13、F.13、F13、J 13、JL 6、容克 | 低翼、金属折纹、深色机鼻与后置客舱方窗 | 未找到 |
| f15-caproni | Caproni Ca.60、Transaereo、Noviplano、卡普罗尼 | 三组三层主翼、中间组降低、长窗船身 | 未找到 |
| f15-peyret | Peyret Tandem、Alérion、Tandem Glider、佩雷 | 无桨、等宽前后翼、弧形上扬的翼梢 | 未找到 |
| f15-sealion | Supermarine Sea Lion II、Sealion、G-EBAH、海狮 | 窄长竞速船身、上置单桨、上下不等宽双翼 | 未找到 |
| f15-jabiru | Farman F.121、F.3X、Jabiru、F-ESAR、法曼 | 高翼、钝首客舱和两侧串列短舱 | 未找到 |

排除误命中时查看了字符串的上下文。Supermarine 对应 `swiftfr5` 的 Swift FR.5，J 13 为循环计数，F 121 来自几何数字片段。展品中 CA60 和 JL6 等短串嵌在编码数据中，所属展品的实际标识与候选不一致。

外部排除表沿用任务指明的 E7 波-2、伊-16、米格-3、雅克-3、拉-7 和其余分组的具体型号。未读写 A/E 组成果。八项均为 1910–1924 年民用、竞赛或早期试验题材，没有采用 1925 年和其他 F 组点名机型。各项分别建模，未用单一轮廓换色充数。

静态查询能识别目录标识、命名几何和相关字符串，不能穷举未知命名的内嵌模型。未运行混合游戏，也未核验其他并行会话尚未披露的临时选型。
