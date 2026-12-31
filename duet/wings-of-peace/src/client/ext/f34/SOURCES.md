# F34 素材、许可与查重

## 唯一起点

只读核对用户指定的 Wings-of-Peace-Merged-Source.zip v0。文件为 21,972,211 字节，含 974 个文件和 44 个目录，SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。使用工作区已有的相同 Library ID、相同字节指纹副本，未展开全站，未启动游戏。仅查阅相关美术目录、外观片段、扩展说明与依赖版本。D2 仅作只读外观比对。

## 查重范围和结论

| 查找内容 | 命中与处理 |
| --- | --- |
| `f34.swallow-vale`、燕草坡、Swallow Vale、野地机场、乡野、乡村机场、草地跑道、机库，及 hangar、airport、airfield、airstrip、runway、aerodrome、barn | v0 的 `src/client/render/env.ts` 有半圆筒顶金属机库，`terminalArt.ts` 的 `hangarFront` 有灰色网格门和窄窗，`big/scenery.ts` 有通用坡顶建筑。没有检出同名、同 ID 或完整对应的造型组合。保留既有项，不替换或复刻。 |
| 草地、跑道、天空 | `grass.ts`、`fieldVerge.ts`、`terrain.ts`、`sky.ts`、`cloudDeck.ts` 与 `textures.ts` 已包含通用地表、草缘、天气和 `runway`、`runwaySnow`、`runwayPatina`、`runwayFjordThaw`。F34 在自己的局部平面上绘制割草明暗与旧土痕，采用分层山色和立体积云，不添加同名材质。 |
| 资产名录和几何 | v0 压缩包目录未见独立 .obj、.glb、.gltf、.fbx 文件。另查美术模块中的 `cerca_madeira`、`arbustos`、`kit-cidade`、`kayquer` 及相近词。原有 `grove.ts` 和街景的树丛是其他几何。仅用两件外部小品配景，不单列为新型号。 |
| D2 候选 | 只读比对 Wing-of-Peace-D2-Airbase-Visuals.zip 的 `src/client/ext/airbase/README.md` 美术清单。避开 gb 赤榆砖拱和阶梯立面、jp 青岬非对称折板、ma 琥珀谷叠拱与攒尖顶、br 晴湾锯齿顶。未做塔楼、地勤工坊、仓库、风向袋、边灯、标牌、行李车或装饰伞。 |
| 本次新增 | 一处虚构的民用乡野布景，采用左右对称双折屋顶、窄脊窗、双片青绿门、日轮燕徽和野花庭园。未命中等同的整景。只对题目相关清单和形状作人工查重，未对未交付的其他候选进行全库网格相似度测试。 |

## GitHub 模型检索

建模前检索 GitHub 仓库和文件。检索词包括 `grass airstrip hangar 3d`、`airfield hangar CC0`、`low poly glider hangar`、`gambrel hangar gltf`、`low-poly countryside airfield`、`hangar.glb CC0`、`airstrip.gltf`、`gambrel hangar obj`，另以 `site:github.com` 补查 low-poly、grass airstrip、countryside、hangar、glider、CC0 和 MIT。

| 仅考虑的目录 | 判断 |
| --- | --- |
| [GrokCodeReliant / OpenKit3D](https://github.com/GrokCodeReliant/OpenKit3D/blob/ca9d40f3a1c73653f92b09acfc5c9e365bae0573/README.md) | 目录将机库件列为科幻货舱主题。CC0 1.0，未采用。 |
| [Enginar140 / hangar-worlds](https://github.com/Enginar140/hangar-worlds/blob/0fc74cc9a5cd0964e4c3dc0d5e328373f8275ff1/README.md) | 说明页表明为仿真场景，非本组所需单体美术。页面标注场景 MIT、部分地面纹理 CC0。仅据介绍排除，未取用场景、程序或数据。 |
| [kayquer / Kit Cidade Low Poly](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/README.md) | 区域机场属于城市拼块，与本组造型不匹配。该作者公开源美术包中的木栏与花丛适合花园，采用下表两项。 |

本轮未找到同时符合乡野双折顶机库轮廓、非仿真单体、三档展示及可追溯许可的整景。机库、徽章、彩旗、草卷、树冠、野花、地面着色、山形、积云和飞燕由本组使用几何及着色代码绘制。没有复制外部场景构图、程序、贴图、游戏拆包或建筑图纸。

## 实际采用的两个模型

两件均由 kayquer 公开，来源页列出 Kayque Rotondo 与 Cláudia Dias Roxinol 的教育项目背景，并说明原始模型和 Blender 脚本的制作方式。使用作者主动发布的独立模型文件，只读取 GLB 的顶点和索引。固定提交为 `7936e2e069c0dee5804eff67b023a3f982af415d`。[许可原件](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/LICENSE)随附为 `CC0-1.0.txt`。

| 模型、作者及原始 URL | 原始 SHA-256 | 授权、处理和义务 |
| --- | --- | --- |
| [木栏 cerca_madeira.glb · kayquer](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/cerca_madeira.glb) | `46adfd08f9b96cd966c817eb0b5c3adda31d72030d6479f4d0e53d7f6de47e99` | CC0 1.0，可修改、再分发和商用，无强制署名。保留 348 面，调为木色，截取花园视觉片段。 |
| [花灌木 arbustos.glb · kayquer](https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/vegetacao/arbustos.glb) | `f1153f33a888d8a47d3c2fbc722f49d97b8503c2d59cf057cb01779cde7999b7` | CC0 1.0，可修改、再分发和商用，无强制署名。保留 200 面，调整花叶色阶、缩放与朝向。 |

转换时分别核对 GLB 声明长度与 Git blob，木栏为 `8cc5a76ec6e7e96a0d0167e298c951fa9c3c6f5d`，灌木为 `d5e9292ec692f2011828ab589a11fb8571644731`。按部件合并重合点，位置量化为万分之一局部单位，数据单独放在 `garden.js`，在 `orchard.js` 中重算法线、调整颜色并合批。无需下载模型。CC0 不提供担保，也不授予商标权或暗示背书。CC0 仅指上述两件外部数据。

## 本机依赖

- [Three.js 0.186.1](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8) 来自 v0 既有依赖，作者为 three.js authors，MIT。保留版权及许可文本，详见 `THREE-LICENSE.txt`。生成本地预览时同时内嵌此声明。
- [esbuild 0.25.12](https://github.com/evanw/esbuild/tree/208f539945b145e7c9d6d844290f81c3fe5af320) 由 Evan Wallace 开发，MIT。仅作为本机打包工具，未分发工具本体。附 `ESBUILD-LICENSE.txt` 供保留版权及许可文本。

未将上述许可扩大到原游戏、本组其他代码或用户作品。
