# F8 · 原包静态查重

唯一基线为 Wings-of-Peace-Merged-Source.zip v0。直接只读打开带原 Library 身份的同字节工作区副本。核对 Library ID、版本、尺寸和 SHA-256 后，从 ZIP 内存读取必要的外观记录。未展开整个工程或运行其中的程序。

- Library ID `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 委派指定 file ID `file_00000000a7c09211ba12b1843fbc60a1`
- 21,972,211 字节，974 个文件，44 个目录
- SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`

扫描全包文件名及 76 条选定路径，详见 v0-files.txt。核对 formalAirLooks、flightRoster、heritageCatalog、heavyCatalog、英中名称、涂装键、展品目录、模型映射、newjets 外形 ID 与 contours、coldwar 的 30 个 ID。混合目录只看外观标识和名称部分。排除 HTML 长编码字符串的伪命中。全包未见独立 GLB、glTF、OBJ、PLY、FBX、DAE 或 F8 目录，还核对了内嵌展示文件名和相近外形的程序化模型映射。

| 目标与检索别名 | 原包证据 | 判定 |
| --- | --- | --- |
| 幼狮、幼獅、Kfir、Kefir、F-21A、כפיר | heavyCatalog.ts 第 6 行的 Backfire 含 kfir 字母串，名称为图-22M3。heritageCatalog.ts 第 9 行与 render/heritageArt.ts 第 54 行的 mirage3c 是幻影 IIIC。 | 排除字串误命中和近似三角翼。未发现完整幼狮，新增独立外形。 |
| 狮、獅、Lavi、Lion、לביא | lang/data_zh.ts 第 51 行“鹰狮”对应 JAS 39 Gripen，render/models_air.ts 中另有 GRIPEN。 | 中文名称部分相同，未发现完整 Lavi，新增。 |
| 鹞、鷂、Harrier、GR3、GR.3、P.1127、Kestrel、AV-8A/B/C | flightRoster.ts 第 93 行和 ext/newjets/specs.js 第 95 行均为 av8b / AV-8B Harrier II。ext/newjets/contours.js 第 789 行也对应 av8b。render/airStudyMesh.ts 第 56 行注明 Kestrel 属虚构展品。 | 既有 AV-8B 与 Kestrel 保留，未发现 GR.3 完整对应。 |
| 海鹞、海鷂、Sea Harrier、SHAR、FRS.1、FRS.51、FA.2 | formalAirLooks.ts 第 10、22 行及 render/galleryCabinNewJets.ts 第 61 行将现有鹞指向 AV-8B。无匹配海鹞的单独外形映射。 | 选 FRS.1 风格。机鼻、舱盖、背线、主翼、平尾与垂尾均分别绘制，避免只换色。 |

结论限定于指定 v0 和已告知的 A/E 占用范围。未读取或改动 A/E 候选工程。E 组已处理的 AV-8B、历史外观及其他占用项均未制作。没有将幻影 IIIC、鹰狮、AV-8B 或 Kestrel 复制入本包。未对任意压缩二进制做无标识图形反向识别。
