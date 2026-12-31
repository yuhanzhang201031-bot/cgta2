# F23 · 查重、来源及许可

## 只读基线

只用用户给出的 Wings-of-Peace-Merged-Source.zip v0 作基线。核验本机已有副本的 Library ID 和版本扩展属性、文件大小、SHA-256、ZIP 文件及目录条目数。

| 字段 | 结果 |
|---|---|
| Library ID | `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245` |
| 委派所列文件 ID | `file_00000000a7c09211ba12b1843fbc60a1` |
| 版本 / 字节 | 0 / 21,972,211 |
| SHA-256 | `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990` |
| ZIP 条目 | 974 文件、44 目录 |

静态检查 ZIP 条目名、可视资产 ID、名称、别名、舰形分支及外观生成代码。核对目录包括 `src/client/render/`、`src/client/lang/`、`public/exhibits/`、`licenses/OPEN-SOURCE-MODELS.json`，以及舰艇、皮肤和涂装名录中的标识。未运行任何 v0 游戏模块。

| 目标 | 查重关键词举例 | 几何复核与处理 |
|---|---|---|
| 戈尔什科夫 | Gorshkov、Gorškov、Горшков、22350、Kasatonov、Golovko、戈尔、戈什 | `models_modern.ts` 的 FREMM 及其衍生外观未对应。按护卫舰造型新增。 |
| 库兹涅佐夫 | Kuznetsov、Кузнецов、库兹、库茨、涅佐、1143.5、Tbilisi、Varyag、辽宁、山东 | `practiceCarrierArt.ts` 将 flight-deck 生成成平直矩形。未发现对应的外挑、上翘甲板及配套外壳。新增。 |
| 光荣级 | Slava、Слава、光荣、光榮、1164、Atlant、Moskva、莫斯科、Varyag、瓦良格、Ustinov | `kirov` 与 `sh_vesper` 为另一舰形及其衍生外观。未发现光荣级别名或独立对应几何。新增。 |

`models_modern.ts` 的六个基础 ID 为 burke、type055、type45、atago、kirov、fremm。另核对 sh_tico、sh_sejong、sh_sachsen 和 `fleet.ts` 的衍生 ID、`models_naval.ts` 的舰形分支、`models_bb_ships.ts` 中的十种战列舰和工作船外观。ZIP 中没有独立 glTF、GLB、OBJ、FBX、DAE、STL、Blend 或 PLY 几何文件。E10 至 E14 的交付文件名和 README 只用于核对任务边界，未将其作为模型或代码来源。未动 A、E 组或任何公用文件。

## GitHub 先行检索

下列检索均在开始绘制前完成。GitHub 仓库搜索下列六个短语未返回仓库。GitHub 文件搜索命中的是文件名的文本引用或配置。另用 site:github.com 加型号和 3D、Blender、GLB、OBJ、glTF、CC0、CC BY、license 等词复查。可见结果内无同时能核实模型作者、可用且可修改的许可证、固定版本与非拆包来源的适用外壳。未下载、运行或移植命中项目。

| 舰形 | 仓库搜索 | 文件搜索 | 取舍 |
|---|---|---|---|
| 戈尔什科夫 | Gorshkov 3D model、Gorshkov gltf | Gorshkov.glb、Gorshkov.obj | 命中名称所在的测试、编辑器代码路径，未取得可验证的模型。 |
| 库兹涅佐夫 | Kuznetsov carrier 3D、Kuznetsov glb | Kuznetsov.glb、Kuznetsov.obj | 命中属性 XML、游戏模组配置和无关文本，均排除。 |
| 光荣级 | Slava cruiser model、Slava cruiser blender | Slava-class.glb、Moskva.glb | 文件检索无命中。补查 Slava class / Moskva cruiser 也未确认合适模型。 |

以下仅为排除记录。链接指向检索到的仓库版本，不属于使用清单，未读取或运行其中的功能模块。

- [Rail1003/Mor_Boy](https://github.com/Rail1003/Mor_Boy/tree/e9170d271d64f9f3e73c486958c9c072c0fcecda) 和 [fzlzjerry/flight-simulator](https://github.com/fzlzjerry/flight-simulator/tree/5681e29e4f054c246da3ac2ed185b68e8b26cd57) 只看到编辑器与测试文件路径。
- [Vyrtuoz/Tacview](https://github.com/Vyrtuoz/Tacview/tree/fa34e7726016ce47b99e2aaec8444780b2d9603e) 和 [SEST-HOBBY/Seapower-mods](https://github.com/SEST-HOBBY/Seapower-mods/tree/7c4e775307bb0cabc22515780752daa55177257b) 只看到属性与配置路径。未据此推断资产授权。

## 使用清单

| 项目 | 作者或来源 | 许可证、URL 与固定版本 | 附加义务 |
|---|---|---|---|
| 戈尔什科夫舰形及涂装 | 本次 F23 原创，`vessels.mjs` 内 gorshkov | 无外来模型、URL 或提交，几何指纹见 results.json | 未引入第三方模型署名义务 |
| 库兹涅佐夫舰形及涂装 | 本次 F23 原创，`vessels.mjs` 内 kuznetsov | 无外来模型、URL 或提交，几何指纹见 results.json | 同上 |
| 光荣级舰形及涂装 | 本次 F23 原创，`vessels.mjs` 内 slava | 无外来模型、URL 或提交，几何指纹见 results.json | 同上 |
| 共用绘制、翼形、标记、预览海面与灯光 | 本次 F23 原创，surface、hulls、studio 等本组文件 | 无外来模型、照片、贴图或字体文件 | 不改原项目许可 |
| Three.js 0.186.1 | three.js authors，2010–2026 | MIT，[固定提交 9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8)，[npm 0.186.1](https://www.npmjs.com/package/three/v/0.186.1) | 分发副本或重要部分时保留版权及 MIT 许可全文。包内附 THREE-LICENSE.txt。引擎沿用 v0 依赖，不打包。 |

Three.js 的固定提交取自本机 npm 版本元数据中的 gitHead。其 dist.integrity 与 v0 的 package-lock.json 一致，值为 `sha512-blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA==`。许可证直接取自 v0 的 `licenses/three.txt`，与本机依赖的 LICENSE 字节相同，SHA-256 为 `8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc`。

原创新增部分作为本项目委托成果交付，未替用户指定开源许可证。Node.js、TypeScript、Python、Playwright、Chromium 仅用于本机检查或预览，未随包分发。
