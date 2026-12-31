# F28 · 外观查重记录

## 唯一输入

- 文件名为 Wings-of-Peace-Merged-Source.zip，版本 0。
- Library ID 为 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`。
- 委托指定的底层 ID 为 `file_00000000a7c09211ba12b1843fbc60a1`。
- 使用本机已物化的同名原始归档。只读确认 Library 文件 ID 和版本扩展属性，核对 21,972,211 字节、974 个文件、44 个目录，以及 SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。读取 ZIP 中的名录和美术文本，没有整站解压或执行原包。
- v0 没有本组路径。核心几何采用程序绘制。在归档名录中没有找到 GLB、glTF、OBJ、FBX、STL、DAE、PLY、BLEND、3DS、USD、USDZ 或 BIN 扩展名的独立几何文件。

## 先查重，再选型

扫描归档路径，以忽略大小写、兼容空格、连字符和下划线的词边界检索中英文名称和别名。复核车辆 ID、显示名、外观分支和专有几何构造名称。宽松搜索出现过词内子串和编码文本命中，例如 separately 中的 ratel。按词边界和外观上下文复核后均无对应车型。

重点复核的 19 份名录及美术文件如下，仅用来读出名称、标识和外观映射。

- `src/shared/` 下 vehicles.ts、tankgeo.ts、skins.ts、fleet.ts。
- `src/client/render/` 下 register.ts、models.ts、models_tank.ts、models_ground.ts、ifvDetail.ts、groundFinish.ts、skins.ts、standins.ts、plating.ts、atelier.ts。
- `src/client/street/` 下 art.ts、harborSedan.ts、railArt.ts、lotArt.ts、metroCommuter.ts。

已经排除 M3A3 Bradley（m3a3，bradleyHull）与 BMP-2M Berezhok（bmp2m，bmpHull）及其换名、换色变体。另排除了 Skorpion（wheeled_atgm）、HELIOS-M（laser_aa）及原有十五款坦克。没有以游戏现有 8 轮外观改涂装充数。只核对了 E13、E14 交付名录与说明，前者为原 15 款车体装饰，后者为民用车辆。没有复用或修改其他组代码，也没有触碰 A、历史飞机及舰船资产。

| 本组 ID | 车型与地区 | 核对的名称或别名 | 与本组其他车的区分 | v0 完整外观 |
|---|---|---|---|---|
| puma | 德国 Puma | SPz Puma、美洲狮 | 双折肩、偏置顶块和深侧片 | 未见 |
| cv90 | 瑞典 CV90 | CV9040、Strf 90、Strf 9040、Stridsfordon 90、Combat Vehicle 90 | 低后平台、分齿短裙和密排小轮 | 未见 |
| zbd04a | 中国 ZBD-04A | ZBD-04、WZ502、04A 式、04 式步 | 抬唇、圆顶和低平车身 | 未见 |
| warrior | 英国 Warrior | FV510、MCV-80、武士 | 方肩、双层侧箱和高窄车顶 | 未见 |
| k21 | 韩国 K21 | K-21、KNIFV | 双片外展侧面和中段收腰 | 未见 |
| vbci | 法国 VBCI | VBCI | 直尾、高车侧和偏置小顶 | 未见 |
| freccia | 意大利 Freccia | VBM、箭式步、弗雷恰 | 低斜长车首和宽侧棱 | 未见 |
| ratel | 南非 Ratel 20 | Ratel、蜜獾、獾式步 | 前置玻璃舱、三轴轮廓和错距车轮 | 未见 |

八款均为本组新作。同一套绘制工具只共用基本形状和画面风格。逐车车体截面、侧面折线、上部块面和轮带布局在 tracked.js 与 wheeled.js 内独立构成。检查结果包含位置缓冲指纹，涂装颜色不参与指纹计算。

本记录以指定 v0 与既有交付名录为界，不能代表未合并、未提供的其他版本。

