# F27 查重记录

唯一制作基线为 Wings-of-Peace-Merged-Source.zip v0。读取了已带对应 Library 身份的本机副本，版本为 0，大小 21,972,211 字节，974 个文件，44 个目录。文件名、版本、大小与 SHA-256 均吻合。

- Library ID 为 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 源文件 ID 为 `file_00000000a7c09211ba12b1843fbc60a1`
- SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`

只读比对压缩包内的名录、名称、别名、每车型几何键、外观键、审计状态与资源文件名。未运行 v0，未解压全站。E13 仅作为排重清单，未导入其实现。E13 核对件为 Wings-of-Peace-E13-Tanks-Source-v0.zip，SHA-256 为 `84215b66fb8dd18e821910f6c97ff0d3c05002da529ba8c15ab6cfdef606e104`。

| 目标 | 已有 ID | vehicles.ts | tankgeo.ts | groundFinish.ts | skins.ts | asset-audit.json | E13 index.ts | 结论 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 99A / Type 99A / ZTZ-99A | type99a | 338 | 239 | 20 | 28 | 582 | 36 | 原版 rebuilt，跳过 |
| 15 式 / Type 15 / ZTQ-15 | 无 | — | — | — | — | — | — | 缺失，自制 |
| T-90M / T90M / Proryv | t90m | 326 | 179 | 17 | 26 | 357 | 33 | 原版 rebuilt，跳过 |
| 豹 2A7 / Leopard 2A7 | leo2a7 | 314 | 85 | 12 | 26 | 134 | 28 | 原版 rebuilt，跳过 |

表中数字是对应版本的行号。vehicles.ts、tankgeo.ts、skins.ts 在 src/shared，groundFinish.ts 在 src/client/render，E13 index.ts 在其压缩包的 src/client/ext/e13-tanks。v0 的 asset-audit.json 中 tanks 共 15 个 ID，与 E13 的 15 项一致。已有三项均指向独立的外观几何条目和 src/client/render/models_tank.ts 构建入口，在 src/client/lang/data_zh.ts 中也核对了本地化命名。日本 Type 90 和 T-90M 分属不同 ID。

排查 15 式时纳入大小写、空格、连字符与下划线变化，并检索 15式、十五式、一五式、ZTQ、Type 15、轻坦、轻型坦克、light tank 等名称。VT-5 仅用作可能误标的扩展检索词。v0 名录、外观键、几何键、皮肤及中日文文本均无相应条目，资源目录也没有同名外部网格。F27 的 f27-ztq15 仅为新增外观标识。
