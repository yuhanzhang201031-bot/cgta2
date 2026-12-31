# M10 · 美术来源与筛选

## 采用的素材

使用用户提供的《和平之翼》V175M9 完整 Source.zip 独立副本。四分卷未见。源文件位于 `wings-of-peace/src/client/ext/ww2tank/`。车型与 ID 对照来自该目录的 catalog.json 和 src/client/render/glbTanks.ts。原网格、原色和贴图来自该目录的 models 及 models/lod1。版本与各输入 GLB 的 SHA-256 见 parts.json。

本轮沿用已在 A2 整理的 GitHub 美术。上游为 Muster project / Kenton Wang，Copyright (c) 2026 Kenton Wang，MIT。须随相关素材保留完整的 LICENSE-Muster.txt。A2 的补建、涂装、游戏文件沿用项目自身授权。MIT 声明覆盖对应上游内容，不代表整个游戏另行改授 MIT。

- [Muster WWII Model Archive](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4)，固定提交 `7d2fa86ebc3b999eaf085831cdcd5dccefea63d4`。
- [许可原文](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/LICENSE)允许使用、修改、分发和销售，并要求保留版权及许可声明。main 与固定提交 LICENSE 的 Git blob 均为 `8916ad9e1f054eca4810a9490074c4aa3cbd627f`。
- [项目说明](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/README.md)与[作者来源表](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/docs/PROVENANCE.md)说明模型和纹理由项目程序生成。
- [四号 H](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/panzer-iv-h.asset.ts)和[虎式 I E](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/tiger-i.asset.ts)是 A2 的两个主要德国基础模型。三号 L、豹式 D 由 A2 补建，部分外观沿用[四号附件](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/panzer-iv-h/fittings.ts)。A2 已统一重做轮履和涂装。上游归属与 A2 改动详见原包 ww2tank/SOURCES.md 德军四行。原包引用的[英国坦克博物馆德军车型资料](https://tankmuseum.org/article/german-tanks-kursk)供审图参考，未复制照片。
- M10 从 A2 原 GLB 的 Hull 拆出近景轮面，保留轮心、颜色、UV 和内嵌贴图。依据同版美术轮廓新建分段履带表面、磨痕、远景简化轮面及循环关键帧。GitHub 检索中未见能直接替代四款 A2 局部、同时匹配节点和涂装的已许可动画包。无其他游戏拆包、无第三方游戏客户端资产、无 GPL 附件。

## GitHub 核查

仓库搜索按名称或说明查询，每组取前 8 项。以下是本次返回的仓库，空结果只表示该查询未返回仓库。

1. [Panzer III 3D model](https://github.com/search?type=repositories&q=Panzer%20III%203D%20model)　KripaluSonar06/EdgeXtrude_3d_Printing_Project
2. [Panzer IV blender](https://github.com/search?type=repositories&q=Panzer%20IV%20blender)　未命中
3. [Panther Ausf D gltf](https://github.com/search?type=repositories&q=Panther%20Ausf%20D%20gltf)　未命中
4. [Tiger I tank blender](https://github.com/search?type=repositories&q=Tiger%20I%20tank%20blender)　未命中
5. [low poly ww2 tanks](https://github.com/search?type=repositories&q=low%20poly%20ww2%20tanks)　未命中
6. [tank tracks glTF](https://github.com/search?type=repositories&q=tank%20tracks%20glTF)　未命中
7. [tank tracks animation blender](https://github.com/search?type=repositories&q=tank%20tracks%20animation%20blender)　未命中
8. [tank road wheels 3d model](https://github.com/search?type=repositories&q=tank%20road%20wheels%203d%20model)　未命中
9. [Muster ww2 tank models](https://github.com/search?type=repositories&q=Muster%20ww2%20tank%20models)　Kenton-GMI/muster-ww2、codezonegamessoftware-star/muster-ww2、aisukora0712u/muster-ww2、izzetalsan/muster-ww2、Juanmaes83/muster-ww2、YuryKonvpalto/muster-ww2、MorMar7/muster-ww2
10. [German tank 3D model](https://github.com/search?type=repositories&q=German%20tank%203D%20model)　ashiqurrahmankhan21st/GermanTankDestroyer_E-25

按项目说明排除用于实体打印的 EdgeXtrude 和车型不符的 E-25。Muster 的同名仓库采用原始作者仓库。分支检索翻页结束仅见 main。旧提交也按 Tiger、Panzer、tracks 检索，核看了 [5893b24 的旧来源表](https://github.com/Kenton-GMI/muster-ww2/blob/5893b24aa3d2d92933ff0f4f929cbef8c273949e/docs/PROVENANCE.md)，其中四号 H 已有、虎式 I 尚未列为可用，以及 [1b15f66 的旧版说明](https://github.com/Kenton-GMI/muster-ww2/blob/1b15f66f3063d05709fc814703746d9aa576e3da/README.md)。沿用 A2 固定提交以维持来源一致。

## 验证工具

Three.js authors，MIT。独立渲染用 V175M9 内置 Three.js r170 和官方 [GLTFLoader](https://github.com/mrdoob/three.js/blob/r170/examples/jsm/loaders/GLTFLoader.js) 与 [BufferGeometryUtils](https://github.com/mrdoob/three.js/blob/r170/examples/jsm/utils/BufferGeometryUtils.js)。两个文件已按 GitHub Git blob 核对，分别为 af826a55d33d38d723ba509b52303594f44a025e 和 cc3e4ef8ea6f15c52e7cf132b7292632f6dcad10。结构检查用 Khronos Group 的 [glTF Validator](https://github.com/KhronosGroup/glTF-Validator)，Apache-2.0。工具代码不随零件分发。
