# F31 查重记录

## 只读基线

唯一项目基线为 Wings-of-Peace-Merged-Source.zip v0。复用工作区内带相同 Library ID 和版本扩展属性的只读副本。文件 ID 来自任务给定标识。核对文件长度、SHA-256、ZIP 内 974 个文件、44 个目录和各项 CRC。原包没有 F31 路径。

- Library ID　`libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 文件 ID　`file_00000000a7c09211ba12b1843fbc60a1`
- 长度　21,972,211 字节
- SHA-256　`106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`

## 筛查与排除

设计前列出原包美术路径，检查 ID、名称、车种词、外观几何入口，再核对 E14 名录与几何。原包未见 GLB、glTF、OBJ、FBX、STL 或独立同类车辆模型文件。这里的查重涵盖程序生成的轮廓。

| 参照处 | 排除的外观 |
|---|---|
| `src/shared/vehicles.ts` 中的外观标识和名称、`src/client/heritageCatalog.ts`、`heavyCatalog.ts`、`asset-audit.json`、`licenses/OPEN-SOURCE-MODELS.json` | 原有载具条目全部保留。没有注册、替换或重新涂装现有型号。 |
| `src/client/street/art.ts` 的 smallCar、`harborSedan.ts`、`railArt.ts` 的 coach | 既有轿车、厢式车、出租车、掀背、SUV、电动车、海港轿车及轨道车。 |
| `src/client/render/inspectionCart.ts`、`repairCrew.ts`、`fieldTrim.ts`、`models_ground.ts` 的外观名、`pacificQuay.ts` 的 truck 词项 | 排除检查推车、工具推车和已有车壳。码头 truck 词项指车道。 |
| E10、E11、E12、E13 的现有候选包名录 | 既有舰船和 15 款车体增补不在本组选型中。无 A、E 组资源进入 F31。 |
| E14 的 index.ts、ACCEPTANCE.md、freight.ts、yard.ts | 排除 sedan 海港轿车、parcel 邮运厢车、bus 公交、roller 双钢轮压路机、forklift 叉车、port 集装箱拖车、cab 列车头车、coach 列车中间车。 |

## 最终 ID 和别名复扫

将名称转为小写并去掉空格、下划线、点、斜杠和连字符。在 v0 美术和名录范围的 215 个条目内比对下面的标识与常用叫法，另查 E14 的 TS 和 Markdown。对 shared 只取名称、别名、标题和 ID 字段。上述范围内未发现下列完整检索词，且几何入口比对没有发现同款整车。检索词包含本组自定名和查重用的同义词，不是历史型号或别名断言。

| ID | 名称和检索词 |
|---|---|
| f31-hayrick | 麦垛、草料篷车、草料车、蓬布卡车、布篷货车、canvas hay lorry、canvas truck、hay lorry、hayrick、hay truck、covered lorry |
| f31-milk | 白溪、鲜奶罐车、运奶车、牛奶罐车、奶罐车、dairy tanker、milk tanker、milk truck、milk lorry |
| f31-estate | 榆湾、木框旅行车、木骨旅行车、木饰旅行车、wooden estate car、woodie wagon、station wagon、woody wagon、estate car |
| f31-bakery | 晨炉、流动面包房、面包摊车、烘焙车、mobile bakery、travelling bakery、traveling bakery、bakery truck、bread wagon、baker van |
| f31-crawler | 赭石、履带推土机、推土车、推土机、canopy crawler、bulldozer、crawler dozer、crawler tractor |
| f31-tipper | 砾雀、前斗翻车、前翻斗车、翻斗车、前斗车、front skip dumper、front dumper、site dumper、tipper、skip loader |
| f31-wire | 赤轮、卷线拖拉机、卷线车、线盘拖车、电缆拖拉机、reel tractor、cable reel trailer、cable drum trailer、cable tractor、wire reel |
| f31-trestle | 松架、木材跨运车、跨运车、木料跨车、木材搬运车、timber straddle carrier、lumber straddle carrier、straddle carrier、lumber carrier |

前四辆分别以弧形篷架、椭圆罐体、木饰行李架、侧向摊位为主形。后四辆分别采用履带宽铲、敞斗偏座、大小轮与独立卷盘挂车、高架跨木车体。共用圆灯、轮毂等细节，八套主体与货物构形分别制作。没有把不同涂装计为新车。
