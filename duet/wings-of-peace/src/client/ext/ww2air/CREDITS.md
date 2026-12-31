# 和平之翼 A1 · 素材来源与改动

本包用两个独立的 GitHub 素材项目制作。表中的许可适用于两档 GLB，具体范围见下文。可随游戏保留本文件和相邻的 `licenses/` 目录。模型中的名称、国籍标识和机身字码用于历史题材的识别，不表示任何机构或作者认可本作品。

## 逐机记录

| 文件名前缀 | 机型 | 实际采用的输入及改动 | 模型许可 |
|---|---|---|---|
| spitfire | Supermarine Spitfire Mk Ia | M 的 Mk IXc 机身和垂尾截面、椭圆翼函数。缩短机鼻，改三叶桨、机翼前缘枪口标记、非对称翼下散热器和早期涂装 | MIT |
| hurricane | Hawker Hurricane Mk I | M 的截面和翼型算法。新建机身、外翼收尖、腹部散热器、舱盖及尾翼 | MIT |
| defiant | Boulton Paul Defiant Mk I | M 的截面和翼型算法。新建机身、前座舱、背部四联装炮塔及尾翼 | MIT |
| blenheim | Bristol Blenheim Mk IF | M 的截面和翼型算法。新建短玻璃机首、双星形发动机、背部炮塔和腹部枪舱 | MIT |
| bf109 | Messerschmitt Bf 109 E-4 | M 的 G-6 机身和垂尾截面、梯形翼参数。调整机长、方翼尖、早期机鼻和有撑杆平尾，去掉后期机身鼓包 | MIT |
| bf110 | Messerschmitt Bf 110 C | M 的截面和翼型算法。新建长座舱、双发动机短舱、双垂尾和翼面 | MIT |
| ju87 | Junkers Ju 87 B | M 的翼型算法及 J 的俯视轮廓。采样主翼前后缘，排除轮罩和机身干扰，缩放并加入倒鸥翼折角，补建机身、固定起落架、座舱和纹理 | CC BY-SA 4.0 |
| he111 | Heinkel He 111 H | M 的截面和翼型算法。新建机身、玻璃机鼻、腹舱、发动机舱及大展弦比翼面 | MIT |

## M · 三维参数模型与几何算法

- 作者为 Kenton Wang（Kenton-GMI）。[Muster — WWII Model Archive](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4) 是用 three.js 和 TypeScript 编写的独立模型展示库。[项目说明与素材声明](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/README.md) 明确提到模型、纹理由项目代码生成。
- 原始许可为 [MIT](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/LICENSE)，Copyright (c) 2026 Kenton Wang。完整原文见 [Muster-MIT.txt](licenses/Muster-MIT.txt)。
- 提取自 [Spitfire 目录](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/uk/spitfire-ix) 的 frame.ts、tail.ts、geom.ts 和 [Bf 109 目录](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/bf-109-g6) 的 fuselage.ts、wing.ts、tail.ts、geom.ts。两型的原始数值表收录在 authoring/muster-sections.json。
- 本包将超椭圆截面、翼型与平面形状算法移植为 Python，重新采样曲面，改为飞行姿态。所有涂装、字码、UV 图集、简化网格、动画、GLB 封装和接入代码均为本任务制作。七架标注 MIT 的机型与本包新增通用代码沿用 MIT 条款。再分发时保留对应的版权和许可全文。

## J · Ju 87 主翼轮廓

- 作者为 [Tom Nardi（MS3FGX）](https://github.com/MS3FGX)，作品为 [World War II Aircraft Silhouettes](https://github.com/MS3FGX/WWII-Aircraft-Silhouettes/tree/39597fd4c22fb4c67bf2f722c0f9f72be263d40a)。实际输入为 [PNG/DEU/Ju-87.png](https://github.com/MS3FGX/WWII-Aircraft-Silhouettes/blob/39597fd4c22fb4c67bf2f722c0f9f72be263d40a/PNG/DEU/Ju-87.png)，包内 authoring/Ju-87.png 是未改动的源图。
- [仓库声明](https://github.com/MS3FGX/WWII-Aircraft-Silhouettes/blob/39597fd4c22fb4c67bf2f722c0f9f72be263d40a/README.md) 和 [CC BY-SA 4.0 许可](https://creativecommons.org/licenses/by-sa/4.0/) 允许署名、注明改动后使用和修改，并要求以相同方式共享改编作品。原文见 [CC-BY-SA-4.0.txt](licenses/CC-BY-SA-4.0.txt)。
- 本包的 ju87.glb、ju87-low.glb、预览内对应模型和含 Ju 87 的渲染图（包括总览）按 CC BY-SA 4.0 提供。对外分享该机或衍生版本时保留作者、来源、许可链接、修改说明和相同许可。并保留 M 的 MIT 声明。若只选用其他七型，无需带上这架飞机及其预览、源图或截图。

可放在游戏的素材鸣谢中，配合包内的完整许可证使用

> Aircraft geometry adapted from [Muster](https://github.com/Kenton-GMI/muster-ww2) © 2026 Kenton Wang, MIT. Ju 87 wing plan adapted from [Ju-87.png](https://github.com/MS3FGX/WWII-Aircraft-Silhouettes/blob/39597fd4c22fb4c67bf2f722c0f9f72be263d40a/PNG/DEU/Ju-87.png) by Tom Nardi (MS3FGX). A1 modifications include a three-dimensional inverted gull wing, new fuselage, livery, animation and reduced meshes. Ju 87 models and renders are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## 预览与工具

- three.js authors，[three.js r180](https://github.com/mrdoob/three.js/tree/r180)，[MIT 原文](licenses/Three-MIT.txt)。离线预览内嵌 WebGLRenderer、GLTFLoader 和 RoomEnvironment 等模块。游戏接入文件使用宿主项目的 three 模块。
- 用 [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator) 2.0.0-dev.3.10 离线验证格式。建模脚本使用 NumPy、SciPy 和 Pillow。包内未捆绑这些工具的运行库。

## 搜索与取舍

先按机型名称和常见写法检索 GitHub 仓库及 README，包括 Spitfire、Hawker Hurricane、Boulton Paul Defiant、Bristol Blenheim、Bf 109、Bf 110、Ju 87、He 111，也按 WWII aircraft、3D、GLB、OBJ、Blender 和许可过滤。优先选择作者明确、能修改和再分发的独立素材。没有找到满足来源限制且能直接采用的另五型完整独立机模，因此复用 M 的算法补建。以下项目仅用于核对来源，未取用其模型。

- [WW2-BattleOfBritain](https://github.com/mdayv261/WW2-BattleOfBritain) 是游戏项目。[Heinkel-He-111](https://github.com/FGMEMBERS/Heinkel-He-111) 是 FlightGear 模拟器飞机包。[Machina](https://github.com/al-ex-ai/Machina) 和 [airforce-3d](https://github.com/redjade/airforce-3d) 包含模拟器来源的几何。均予排除。
- 历史机型范围参考英国皇家空军博物馆的[战役机型展览](https://www.rafmuseum.org.uk/midlands/exhibition-items/battle-of-britain-aircraft-face-to-face/)、[Bf 109 E](https://www.rafmuseum.org.uk/london/exhibition-items/messerschmitt-bf-109e-4-b/)、[中队与人员记录](https://www.rafmuseum.org.uk/our-collection/supporting-research/archive-exhibitions/squadron-personal-biographies/)和[战役资料册](https://assets.rafmuseum.org.uk/app/uploads/2024/04/Battle_of_Britain_2024.pdf)。未复制其图片、纹理或模型。

