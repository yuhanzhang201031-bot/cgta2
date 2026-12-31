# F1 查重记录

唯一基线为 Wings-of-Peace-Merged-Source.zip v0。文件长度 21,972,211 字节，974 个文件、44 个目录，SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。原包无 `src/client/ext/f1/`。只读 ZIP 目录和相关条目，全程未启动原站点。

## 方法

逐项查阅 ZIP 文件名，在 77 个与飞机外观、展品、名称和别名相关的条目中检索标识。完整清单与原包内单文件 SHA-256 见 art-inventory.tsv。先统一大小写、全角字符及连字符写法，排除十六进制色值和长编码块。检查纯数字和中文数字形式的歼、殲、J、Jian、JJ、F、沈阳 / Shenyang、成都 / Chengdu，以及 Farmer、Fishbed、Finback、米格和 MiG。复核紧连字符串及前导零变体。对近似项追溯机体、机翼、尾部和舱盖外观定义。未发现独立 GLB、glTF、OBJ、FBX、Blend 或 STL 文件，故同时核对程序化几何及嵌入式展品标识。未把嵌入式字节序列偶然拼出的字母数字串当作模型名。

| 目标 | 原包证据 | 结论 |
|---|---|---|
| 歼-6 | src/client/formalAirLooks.ts 第 10、22 行登记 mig19。src/client/ext/coldwar/specs.js 第 69–81 行和 src/client/ext/newjets/ussr.js 第 10–20 行为米格-19S 的外壳定义。public/exhibits/models/j5.html 是歼-5。 | 原包有同族机型，无歼-6 专属外观或映射。新作独立后掠翼、圆钝机头、宽尾身及双圆尾面。 |
| 歼-7 | src/client/flightRoster.ts 第 90 行和 src/client/ext/newjets/specs.js 第 39–52 行标明 mig21 对应 MiG-21bis。src/client/ext/newjets/contours.js 第 778 行附近有其单独背脊。 | 无歼-7 对应标识或完整变体。新作紧凑三角翼、低背脊及舱盖，不导入米格网格。 |
| 歼-8 | src/client/formalAirLooks.ts 第 22 行，src/client/ext/coldwar/specs.js 第 370 行，src/client/ext/newjets/us22.js 第 51–52 行。 | f8 / f8e 对应美国 F-8E 十字军。未发现早期歼-8。新作长机身和正面环口，不套用 J-7 网格。 |

其他误命中包括 heritageArt.ts 第 119 行的装饰短标，以及嵌入式展品中的连续十六进制表。原包内没有为这三款单独绘制的完整旧图可供重渲，图册以查重事实作前栏，两列视图均来自 F1。检查范围不含外部未合入的候选成果，不改动或重做 A、E 组资产。
