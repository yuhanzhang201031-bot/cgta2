# F26 开工前查重记录与复核

唯一基线为 Wings-of-Peace-Merged-Source.zip，版本 0。核对了 Library 的名称、版本、两个 ID 及大小，并只读打开已有同一 Library 身份的逐字节匹配副本。未解压或运行游戏。

| 项目 | 结果 |
|---|---|
| Library ID | libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245 |
| file ID | file_00000000a7c09211ba12b1843fbc60a1 |
| 文件大小 | 21,972,211 字节 |
| SHA-256 | 106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990 |
| ZIP 条目 | 文件 974，目录 44，F26 目录不存在 |

只读检查外观表和几何入口。以现有外观 ID、显示名、拼写变体、中文名与同型舰名作交叉核验。复核范围包括 render、deck 下的 TS 文件及 vehicles、fleet、skins、liveries、heritageCatalog、heavyCatalog 的名称字段与外观标记，共 181 个文件。未写入共享文件。GLB、glTF、OBJ、FBX、DAE、3DS、STL、PLY、VRM、USDZ、VOX、Blend、mesh、bin 等外部模型文件为零，舰型靠源码造型分支识别。历史截图中的文件名不单独认作可加载模型。

- `models_bb_ships.ts` 的布局映射与 E11 十型相同，排除 iowa、yamato、bismarck、richelieu、kgv、sodak、vanguard、littorio、montana、h39。对应衣阿华、大和、俾斯麦、黎塞留、英王乔治五世、南达科他、前卫、利托里奥、蒙大拿和 H-39。
- 通过 `boatyard.ts`、`models_modern.ts` 与 `models_naval.ts` 排除 E10 既有 burke、type055、type45、kirov、atago、fremm、sh_tico、sh_sejong、sh_sachsen。
- `fleet.ts` 与 `workboats.ts` 中另有 sh_sundog、sh_petrel、sh_solace、sh_vesper、sh_auriga、sh_headland、sh_borealis、sh_lanternreef、sh_ternlight。排除这些外观及 E12 历史风格静态民船 saffron 和 juniper。E10、E11、E12 只核对说明中的范围，未导入其代码。其余 A/E 模型、其他 F 组指定的现代舰艇与潜艇均不在选型中。

| F26 选型 | 代表性检索词与关联名 | 结论 |
|---|---|---|
| 米纳斯吉拉斯 | Minas Geraes, Minas Gerais, São Paulo, 米纳斯, 米納斯, 圣保罗 | 无独立对应布局 |
| 丹东 | Danton, 丹东, 丹頓, 丹顿, 丹東, Condorcet, Voltaire, Mirabeau, Diderot, Vergniaud | 无独立对应布局 |
| 联合力量 | Viribus Unitis, Tegetthoff, Szent István, Prinz Eugen, 联合力量, 团结力量, 特格特霍夫 | 无独立对应布局 |
| 内华达 | USS Nevada, Nevada, BB-36, BB36, Oklahoma, 内华达, 內華達, 俄克拉荷马 | 无独立对应布局 |
| 扶桑 | Fusō, Fuso, Fusou, Yamashiro, 扶桑, ふそう, 山城 | 无独立对应布局 |
| 纳尔逊 | HMS Nelson, Nelson, HMS Rodney, 纳尔逊, 納爾遜, 纳尔森, 尼尔森, 罗德尼 | 无独立对应布局 |

两份地图生成文件曾有混合大小写的连续字母 FUso，均非外观名录或舰型分支。上述结论仅适用于指定 v0 和可核对清单，不涵盖未合入的私有版本。六舰采用不同的船体曲线和独立布置函数，材料替换不计作新造型。

| 渲染入口 | 只读基线 SHA-256 |
|---|---|
| models_bb_ships.ts | 9add765c080799d33bf52183a8a0bcb4ee6de8b0164a5743558e3f6f6adbbcfc |
| models_naval.ts | fa482482083175d384d309e167d8fe5c7e839f84fae56dc582fad610354919d7 |
| models_modern.ts | 9cbcb5d5a7f35700e696f2b9c0cbaa07b73ee8704af9887a549e989b9e9c8d0e |
| boatyard.ts | 4c32f413a3ae13a7b393f2d1d87a2ce4d6901210ea574d6c521d32de3586ac4a |
| workboats.ts | a33b459292417a0d0466f14a1be97bc37839078cd44b9e0395f0f356f8c38821 |
