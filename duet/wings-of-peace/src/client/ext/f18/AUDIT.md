# F18 查重记录

唯一基线为 Wings-of-Peace-Merged-Source.zip v0。复用本机已有的指定 Library 文件只读副本，核对 Library 标识和版本扩展属性，复算 SHA-256，核对 ZIP 文件及目录数量。原包未解压、未改写，没有运行原项目。

- Library `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`，指定版本文件 `file_00000000a7c09211ba12b1843fbc60a1`。
- 21,972,211 字节，974 个文件、44 个目录，SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。
- `audit.py` 比对全包文件名、常见几何资产扩展名及 80 个外观、展品和显示名相关文件。数字编号与别名均无对应命中，厂名命中 4 个文件。完整路径和命中见 `inventory.json`。如需复算可在本目录运行 `python3 -B audit.py /path/to/Wings-of-Peace-Merged-Source.zip`。
- 检查了 models_air、heritageArt、heavyEast、heavyWest、airStudyMesh、standins、airframe、coldwar、newjets 等造型声明和公开展品文件名。v0 内没有单独的 GLB、glTF、OBJ、FBX、AC、BLEND、STL 或 3DS 资产，也没有 f18 目录。公开独立展品涉及 Britannia、歼-5、F-117、MiG-15bis、F-104C。没有同一套外壳可供复用。
- 同厂命中分别为 profiles25 中的 Ar 234 B-2、studies 中的 Me 262 A-1a 和 He 162 A-2、buildJet 中的 Heinkel 说明以及 world21 中的 Alpha Jet A。均已排除。heritageArt 只列 Meteor F.8 及 Mirage IIIC。短词 H7 另有尺寸标注和算式干扰，经人工排除。

|新增 ID|名称或别名|区分外形|
|---|---|---|
|f18-do335|Do 335、Pfeil|前后双桨、十字尾|
|f18-bv222|BV 222、Wiking|船形机腹、双排舷窗、两侧浮筒|
|f18-ar232|Ar 232、Tausendfüßler|短深舱、长尾梁、成列小轮|
|f18-hvii|H VII、Ho VII、Horten|后掠飞翼、双后桨|
|f18-he219|He 219、Uhu|细长前置玻璃舱、双立尾、长侧舱|
|f18-me323|Me 323、Gigant|宽肩、高翼、侧轮罩与六桨|
|f18-si204|Si 204、Siebel|低翼客舱、方窗、圆角双尾|
|f18-ju352|Ju 352、Herkules|方头高翼、三桨、单立尾|

对照现有分工和可见候选名录。E6、E8、E9 的历史外观增量及 E7 已交的波-2、伊-16、米格-3、雅克-3、拉-7 均不在本表。已按 F 组清单排除其他分组，并对照 F15、F16、F17、F19、F20 当前可见的机名或编号。F16 的 Dornier Do X 不是 Do 335。所有新造型以 v0 为唯一项目起点，未从其他任务取用美术或代码。

边界为可识别名录、命名和外观声明抽查，无法涵盖未公开的后续分组变动，未对不具名内嵌网格做全量渲染比对。对照图中的 v0 记录页明确标为示意，未伪造旧机画面。
