# F4 · v0 美术查重

唯一基线为 Wings-of-Peace-Merged-Source.zip v0。

- Library ID `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 委派给出的文件 ID `file_00000000a7c09211ba12b1843fbc60a1`
- 本地只读校对项目包括 Library 标记、版本 0、21,972,211 字节、974 个文件、44 个目录及 SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。

核查 ZIP 全部路径，定向读取 66 份名录、展品、外形、涂装与美术索引文件。检索统一字形、大小写、空格、连字符和俄文写法，忽略 HTML 大段二进制编码。检查匹配的型号标识、形状绑定和几何分支，未执行包内程序。无独立 glTF、GLB、OBJ、FBX、DAE、PLY、STL 或 Blend 文件。public/exhibits 的旧展品中也未找到本组三款。原包没有 src/client/ext/f4/ 目录。

| 目标与检索举例 | 命中复核 | 处理 |
|---|---|---|
| MiG-29K、mig29k、МиГ-29К、米格-29K、Fulcrum-D、29KUB | flightRoster.ts 第 89 行和 ext/newjets/specs.js 第 17 行为 mig29、MiG-29 Fulcrum。contours.js 第 34、769 行对应 mig29，未找到 K 外观或折翼展姿绑定。 | 新作独立折翼外壳。保留原版 mig29。 |
| MiG-35、mig35、МиГ-35、米格-35、MiG-35D/S、Fulcrum-F、29M2 | formalAirLooks.ts 第 10、22 行和新喷气机外观名录只命中同族 mig29。未找到 35 的外观分支。 | 自绘不同机背、舱盖、平展翼和尾翼。 |
| MiG-31K、mig31k、МиГ-31К、米格-31K、Foxhound-K | asset-audit.json 第 2865–2867 行对应 MiG-31BM。render/models_air.ts 第 280、388、1725–1757 行与 galleryCabinSpecs.ts 第 126 行指向 MIG31 与 BM 美术。heavyCatalog.ts 第 3、6 行的 foxhound 仅是 T-4 与 Tu-22M3 的涂装键。 | 保留 BM，另做夸张方肩与双段玻璃的 31K 展品。未制作挂载。 |

检查结论限于指定 v0 的可识别外观、资源名录和可读几何绑定。没有另外加载独立 A 或 E 补丁。各自不相同的轮廓通过素模、俯视图和顶点位置哈希交叉复核。哈希用作本包回归记录，不单独用来判定型号。原版没有同型成品，图册左列据实列明 v0 的收录状态，素模列也是这次新作，不能视作原版截图。

## 主要源文件 SHA-256

```
a4f80b60241c9f21cdee8d365458eb835a9b2233a2921effdafc2755256cb1da src/client/flightRoster.ts
ea53e27f42c6427f5f2fde09f89aae7f226280d7a6452e8b7f1b49b129eccf4f src/client/render/models_air.ts
cf2ced45f6c60d04c2165c2fb40452b50f0febd6d603d12cc7bfa89f274ca891 src/client/ext/newjets/specs.js
56633c49143732eac7635fd91430614336dd7bfea56714edb5ee236934810cc0 src/client/ext/newjets/contours.js
5ecbdc734d1028b698f6a5657830c67936e5466a548b52092c4df91eaa3cb262 src/client/render/galleryCabinSpecs.ts
17bbe6ead13e8b63ab870d71e756990a8ca0e14399f206044489228ffc6e14ac src/client/heavyCatalog.ts
203a99ca98aaaf06e005f72501050e21dc44fb8cef7da6207a5148702fc028f7 asset-audit.json
```
