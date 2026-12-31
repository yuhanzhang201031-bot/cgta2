# F39 查重记录

唯一游戏基线为 Wings-of-Peace-Merged-Source.zip，Library 版本 0。按给定 ID 核对元数据，并只读检查与其 SHA-256 一致的本地压缩包。没有解压或启动整站。

| 核对项 | 结果 |
|---|---|
| Library ID | `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245` |
| 文件 ID | `file_00000000a7c09211ba12b1843fbc60a1` |
| 字节数 | 21,972,211 |
| SHA-256 | `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990` |
| ZIP 中央目录 | 974 个文件，44 个目录 |

## 现有内容和保留决定

- `src/client/flightRoster.ts` 与 `render/airGroundStudy.ts` 中的 `kestrel`、红隼 T-1、Kestrel T-1、ケストレル T-1 为同一展示外观。`ternjet`、燕鸥 T-2、Tern T-2、ターン T-2 亦为已有外观。两者均不重制。
- `render/wingArtFixture.ts` 的 `study-wing-art:left` 和 `study-wing-art:right` 已提供 none、left、right、both 四种静态主翼显隐。`render/models_air.ts` 为红隼建立该分组。`render/airStudyMesh.ts` 和 `render/airGroundStudy.ts` 仅在红隼展示路径启用此项。F39 沿用左右命名约定及 +Z 机头、+X 左侧，未调用、拷贝或覆盖现有实现。
- 抽查范围还包括 `heavyCatalog.ts` 的 8 项、`heritageCatalog.ts` 的 2 项、`ext/coldwar/specs.js` 的 30 个外观 ID 和 `ext/newjets/specs.js` 的 10 个外观 ID，及相关几何名录、`public/exhibits/`、`licenses/OPEN-SOURCE-MODELS.json`。按名称和分组比对的 34 个美术相关文本条目中未见对应的尾段显隐与翼尾联动展示。`contours.js` 内字符串 f39 为颜色值的一部分。
- 检查压缩包路径未见独立 GLB、glTF、OBJ、FBX、DAE、PLY、STL 或 BLEND 文件。所选素材名称 Small Airplane、作者 Balák、原始作品 ID、aircraft.glb 均未在上述美术范围命中。无与所取 36,200 字节 GLB 等长的原包文件。此结论限于外观名录、分组和资产标识，不对宿主所有动态生成网格做几何等价性证明。
- A、E 系列未写入。波-2、伊-16、米格-3、雅克-3、拉-7 和已交的其他历史外观、舰车项目均排除。未读取其他组候选来当作制作基线。

F39 只提供一个隔离展示样件。增加的是三个可独立选择的可见部件、纸片式封边、可回放的分离及淡出表现。无新增游戏机型 ID，无换色重复计数，无宿主注册。
