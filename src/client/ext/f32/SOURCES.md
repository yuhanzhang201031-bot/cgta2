# F32 · 查重与许可

## 唯一项目基线

- Wings-of-Peace-Merged-Source.zip，v0。Library ID 为 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`。
- 指定文件 ID 为 `file_00000000a7c09211ba12b1843fbc60a1`。只读核验了工作区已有副本的 Library ID、版本和数据。21,972,211 字节，974 个文件，44 个目录。
- SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。使用压缩包目录及必要的美术名录、表现层文本、依赖锁信息。未展开全站，未执行包中代码。

## 查重过程

1. 遍历压缩包路径。无 `src/client/ext/f32/`，无单独的 GLB、glTF、OBJ、FBX、STL 条目。展览目录有 9 个文件，按文件名排除。形状核查以程序化美术源为主。
2. 检查 `asset-audit.json` 中 53 个不同外观及地图 ID 和名称，另核对该表的 4 个其他地面条目。查看 heavyCatalog、heritageCatalog、newjets/specs、newjets/studies、coldwar/specs 的外观名称和 ID。后面三份各检出 10、8、30 个 ID，跨表不相加。另查 22 个 LIVERY_IDS、5 个 Kestrel 涂装和 6 个 ThemeId。
3. 在 148 份相关外观名录、声明、渲染文本及两份审计/授权目录中做大小写、空格、横杠、下划线等归一匹配。检索词包括 f32-moonplume、Moon Plume、Lunar Feather、Moon Feather、Lunar Plume、Plume Panel、Feather Marquetry、Crescent Inlay、月翎、月羽、鎏月翎、羽月、珐琅羽、羽状饰板。上述名称和别名未命中。另按 feather、crescent、plume、inlay、enamel 检查近似项。
4. 针对候选按几何和用途复核。HeronAftPanels 为既有侧舱叠板，heronBellyFinish 为腹面饰皮，plating 为船身饰条，groundFinish 为表面修饰，galleryPanel3d 为陈列面板。liveryArt 的 Yoru 月牙属于平面绘画，plume09 是涂装，metroPortStationArt 的镶嵌属于场景。均予保留。未见完整的六片曲面羽、内凹月弧及珠光装饰组合。
5. 本组未接收具体平台型号。排除所有已列 A/E 外观和候选，包括 E7 的波-2、伊-16、米格-3、雅克-3、拉-7，以及 E6、E8、E9、E10 至 E14 的既有外观。没有读取这些组的工作文件。查重限于指定基线和交接清单，未对未合入的其它小组工作执行扫描。

## GitHub 候选

先按仓库名和描述检索 `"feather" "inlay" gltf`、`"ornamental" "panel" "3D" CC0`、`"feather" "3D" model license:cc0-1.0`、`"crescent" "feather" glb`，本次接口都返回零条。再用 `site:github.com` 搭配 `decorative panel gltf CC0`、`crescent feather OBJ enamel panel MIT`、`glTF sample assets iridescent decorative feather ornaments models CC0` 扩大查找。核读下列样例的固定版本说明及署名。

以下三项共用 KhronosGroup/glTF-Sample-Assets 提交 `6927e3f720516e33929f0361d564a2c075f4b3d2`。均仅核查说明，未取得或分发样例的模型及纹理。每项标明的 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 允许使用及改编。若使用，需保留相应署名、版权及已有声明，给出来源和许可链接，标明修改和既有修改说明，不添加限制许可权利的条款或技术措施。

| 固定来源 | 作者及标注 | 授权和附加义务 | 评估 |
| --- | --- | --- | --- |
| [IridescenceAbalone](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/6927e3f720516e33929f0361d564a2c075f4b3d2/Models/IridescenceAbalone/README.md) | Abby Crawford © 2015，Eric Chadwick © 2023 材质 | CC BY 4.0，须按上文保留两项署名 | 天然鲍壳扫描件，没有浮雕曲面羽片 |
| [IridescentDishWithOlives](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/6927e3f720516e33929f0361d564a2c075f4b3d2/Models/IridescentDishWithOlives/README.md) | Wayfair, LLC © 2020，Eric Chadwick 制作 | CC BY 4.0，同上，另有非 Khronos 标记提示 | 具象器皿，有品牌标记提示，形状与用途均不匹配 |
| [IridescenceLamp](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/6927e3f720516e33929f0361d564a2c075f4b3d2/Models/IridescenceLamp/README.md) | Wayfair, LLC © 2022，Eric Chadwick 制作 | CC BY 4.0，同上 | 立体灯具与薄型表面浮雕的轮廓不同 |

## 实际使用

- 月翎、样板、渐色顶点、光晕网格、局部环境光贴图和图标均为 F32 本次自制。没有第三方美术资产、拆包素材、复用轮廓或衍生模型。无上游美术提交或附加模型许可需要随包转授。
- 渲染依赖沿用 v0 的 [Three.js 0.186.1](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8)，[MIT](https://github.com/mrdoob/three.js/blob/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8/LICENSE)，© 2010–2026 three.js authors。提交 `9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8` 由本地 npm 元数据 gitHead 核对。测试用本地缓存匹配项目锁定的 SHA-512。两个模块原样加载，未打入交付包。若另行分发库或其重要部分，需保留原版权和 MIT 许可全文。
- Chromium 与 Blender 仅作本地验证工具，未分发。未打包第三方字体、环境图和应用程序。
