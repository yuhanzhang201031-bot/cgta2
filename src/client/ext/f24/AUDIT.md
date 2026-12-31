# F24 · 外观查重记录

## 唯一制作基线

- Wings-of-Peace-Merged-Source.zip，v0。Library ID 为 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`，文件 ID 为 `file_00000000a7c09211ba12b1843fbc60a1`。
- 21,972,211 字节，974 个文件、44 个目录条目。SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。
- 从 Library 元数据和本地只读副本核实版本、字节数、扩展属性与摘要。直接读取 ZIP 中的必要名称、ID、外观分派、轮廓片段、许可和依赖元数据，没有解包全站或加载游戏。另对照已交接增量包里的 E10–E14 说明，仅用于排重，没有把它们用作创作基线。

## 逐项判定

| 对象 | 检索名称或别名举例 | 核查与处理 |
| --- | --- | --- |
| 出云 | 出云、出雲、いずも、Izumo、DDH-183、DDH-184、加贺、Kaga | 未发现对应完整 ID 或专属外观。场景用练习舰有通用箱形甲板与变体。新增连续单岛、前缘收角和独有的两舷折线。 |
| 伊丽莎白女王 | 伊丽莎白、伊莉莎白、Queen Elizabeth、R08、R09、QE、CVF、Prince of Wales、威尔士亲王 | 以现代航母为目标。练习舰部分变体有附加上层块体，未发现完整的双岛、宽挑台与弯曲前甲板组合。另有 kgv 等历史舰，未按本型号处理。 |
| 地平线级 | 地平线、地平線、Horizon、Orizzonte、Forbin、Chevalier、Andrea Doria、Caio Duilio、D620、D621、D553、D554 | 名为 horizon 的渲染模块承担远景代理。现有 fremm、type45 与 sh_sachsen 各有独立身份，未见本级整套外观。新增独立的收尖船体、前塔与后塔形体。 |

主核查范围为 `src/shared/vehicles.ts` 和 `src/shared/fleet.ts` 的 ID、名称与父系外观，`src/client/lang/` 的名称，`src/client/carrierPractice.ts` 的展示名，以及 `src/client/render/` 下 models_modern、models_bb_ships、models_naval、practiceCarrierArt、boatyard、workboats、shipFinish、shipLod 和 horizon 等美术入口。按大小写、连字符、空格和常用编号核对。对短词和 horizon 一类命中复看上下文，排除方向、远景层和编码数据。基线目录未发现独立的 GLB、glTF、OBJ、FBX、STL、PLY 或 Blend 文件，故进一步检查程序化外观分派。

- 现代外观覆盖 burke、type055、type45、atago、kirov、fremm 以及 sh_tico、sh_sejong、sh_sachsen。已有 10 款战列舰包括 iowa、yamato、bismarck、richelieu、kgv、sodak、vanguard、littorio、montana、h39。
- 另核对 sh_sundog、sh_petrel、sh_solace、sh_vesper、sh_auriga、sh_headland、sh_ternlight、sh_lanternreef、sh_borealis 以及场景名 fp.carrierNorth、fp.carrierSouth、fp.pacificDeck。
- E10 和 E11 是上述既有舰型的外观增强。E12 对应三艘民船和 Saffron、Juniper 两个展示模型。E13、E14 为车体或地面车辆。没有复做这些外观，也未改动 A、E 或任何公用文件。

结论是三个目标均未在核查范围发现完整对应外观。图包左栏采用原版查重记录，无法提供不存在的同型号原版渲染图。右栏展示独立美术入口的实拍截图。核查没有覆盖未知的外部或后续未交接资源。
