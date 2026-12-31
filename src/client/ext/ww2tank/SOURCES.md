# 和平之翼 A2 · 模型来源与许可

## 可放在游戏鸣谢页的署名

> 基础模型、几何工具和部件来自 [Muster — WWII Model Archive](https://github.com/Kenton-GMI/muster-ww2)，Muster project，Copyright (c) 2026 Kenton Wang，MIT。和平之翼 A2 对其进行了改模、补建、减面、重新着色和 glTF 转换。Three.js © 2010–2026 three.js authors，MIT。

请让 [Muster 许可全文](LICENSE-Muster.txt) 随模型和相关代码保留。分发附带的 Three.js 预览页时，保留其中的 [Three.js 许可全文](LICENSE-three.txt)。仅复制鸣谢短句不足以替代 MIT 声明。

## 上游证据

- [固定版本](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4) · `7d2fa86ebc3b999eaf085831cdcd5dccefea63d4`
- [项目说明](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/README.md) 将代码、程序化生成的模型与纹理纳入 MIT 许可。[原始许可](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/LICENSE) 允许使用、修改和再分发，并要求保留版权和许可声明。
- [上游逐项来源记录](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/docs/PROVENANCE.md) 把三款基础模型的作者列为 Muster project。作者说明这些网格由 TypeScript 生成，未导入第三方网格或扫描件。制作时使用了 GitHub 的建模源码，未从任何游戏客户端或资源包提取模型。
- 共同使用的上游工具包括 [kit.ts](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/core/kit.ts) 和 [shapes.ts](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/core/geo/shapes.ts)。可编辑目录中的 `lib/` 是节选、改编和转译后的模块，各文件顶部标有原始路径。原始材质系统及展示场景未带入游戏模型。

## 逐车去向

下表所有上游模型和部件的作者均为 **Muster project / Kenton Wang**，许可证均为 **MIT**。每行覆盖相同文件名的 LOD 0 和 LOD 1。补建、美术调整、涂装与导出由本次 A2 任务完成。

| 文件名 | 使用的原素材 | 修改与补建 |
|---|---|---|
| su-t34-76.glb | [T-34-85 车体](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/soviet/t-34-85/hull.ts)、[储物和油箱](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/soviet/t-34-85/stowage.ts)、[履带路径](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/soviet/t-34-85/track.ts) | 保留底盘相关部分，重新制作 76 毫米炮、六边形双舱盖炮塔、车轮及履带。未使用 85 毫米炮和三人炮塔。储物、翼子板和油箱布置仍含后期参考细节。 |
| su-kv-1.glb | [T-34 灯具与牵引钩](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/soviet/t-34-85/hull.ts) | 调整安装位置。补建 KV 车体、焊接炮塔、炮盾、六轮悬挂、工具箱和通风罩。 |
| su-t70.glb | [T-34 驾驶舱盖、灯和拖钩](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/soviet/t-34-85/hull.ts) | 缩小并调整附件。补建轻型底盘、偏置炮塔、主炮、侧置排气和五轮行走机构。 |
| su-churchill-iv.glb | [灯和拖钩](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/soviet/t-34-85/hull.ts) | 以苏军使用的英国租借车辆计入苏方。补建贯通车身的高位履带、每侧十一轮、侧门、进气箱和铸造外形炮塔。 |
| de-panzer-iii.glb | [四号炮塔外壳、舱口与储物箱](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/panzer-iv-h/turret.ts)、[工具和灯具](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/panzer-iv-h/fittings.ts) | 调整外壳和附件尺寸，补建三号的车体、六轮底盘、附加装甲、炮盾和长身管 50 毫米炮。部分舱口沿用四号造型。 |
| de-panzer-iv.glb | [四号 H 型](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/panzer-iv-h.asset.ts) · [车体](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/panzer-iv-h/hull.ts) · [炮塔](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/panzer-iv-h/turret.ts) · [附件](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/panzer-iv-h/fittings.ts) · [履带路径](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/panzer-iv-h/track.ts) | 保留主体、侧裙和炮塔裙板，简化紧固件、焊缝与弧面，重制八轮行走机构和履带，分离火炮转轴。 |
| de-panther-d.glb | [四号车灯与支架](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/panzer-iv-h/fittings.ts) | 调整、镜像灯具。补建斜甲车体、D 型炮塔外形、圆弧炮盾、长炮、交错轮、尾部双排气管和风扇。 |
| de-tiger-i.glb | [虎式 I E 型](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/tiger-i.asset.ts) · [车体](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/tiger-i/hull.ts) · [炮塔](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/tiger-i/turret.ts) · [附件](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/tiger-i/fittings.ts) · [履带路径](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/tiger-i/track.ts) | 使用上游约 1943 年 7 月的中期型外观。简化重叠负重轮、链节、牵引缆和小零件，保留炮口制退器与尾部滤清器。 |

本包统一重做了履带带体、车轮、车号、阵营识别图案、尘土和迷彩。压入 GLB 的图像为代码生成的 JPEG，顶点色包含材质底色和环境遮蔽。车号仅供游戏识别，不对应已考证的具体车组。

## 其他候选与筛选理由

先在 GitHub 按苏德车型、WWII tank、Three.js、Blender、GLB、模型包及许可等组合检索。未找到同时满足车型、来源可核实、可修改和适用于用途未限定的网页游戏的另外五款完整车模。选用了以上可核实的素材，缺件补建。下列候选未被复制进本包。

- [Spring 1944 美术仓库](https://github.com/spring1944/models) 的完整车型来源与许可未逐件核定，相关[游戏授权说明](https://github.com/spring1944/spring1944/blob/master/docs/License.txt)对非 Lua 内容说明了非商业限制。
- [Tanks3D 许可说明](https://github.com/tourzhao/Tanks3D/blob/main/ASSET_LICENSES.md) 对项目自制程序化美术采用 PolyForm Noncommercial，且部分型号年代不符。
- [Ray-Tracing 中的 T-70 OBJ](https://github.com/Julien-Verdun/Ray-Tracing/tree/main/objects/tank) 未核实到原始作者针对这份模型的明确再分发依据。

## 车型与年代参考

[英国坦克博物馆的苏军资料](https://tankmuseum.org/article/soviet-tanks-kursk)用于核对 T-34 当时的 76.2 毫米炮、T-70 和 KV-1。[德军资料](https://tankmuseum.org/article/german-tanks-kursk)用于核对三号、四号、豹式和虎式。[苏军编制记录第 55 页附近](https://www.generalstaff.org/NAF/Pt_I_1943-1945/943rgab.pdf#page=55)列有近卫第 5 坦克集团军的丘吉尔。上列资料只用于选型，未复制照片、文字或模型。

## 运行与制作工具

- [Three.js r186](https://github.com/mrdoob/three.js/tree/r186) · three.js authors · [MIT](https://github.com/mrdoob/three.js/blob/r186/LICENSE)。预览页内联了渲染、GLTFLoader 和 OrbitControls 所需的代码。游戏模块从宿主项目导入 Three.js。
- [meshoptimizer](https://github.com/zeux/meshoptimizer) · Arseny Kapoulkine · MIT。用于编制时简化网格。GLB 没有解码器依赖。
- [jpeg-js](https://github.com/jpeg-js/jpeg-js) · jpeg-js contributors · BSD-3-Clause。用于编码涂装贴图。
- [glTF Validator](https://github.com/KhronosGroup/glTF-Validator) · Khronos Group · Apache-2.0。用于结构校验。后三项工具由可编辑目录的包清单引用，交付包没有嵌入这些 npm 工具的实现。
