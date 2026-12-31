# A7 素材来源与许可证

[逐文件清单](licenses/manifest.json) 列出 44 项输入的作者、许可证、GitHub 文件链接、授权依据和输入文件的 SHA-256。前 39 项的 id 对应 `assets/regions.glb` 的网格名。所有美术输入来自可修改的素材包和公开高程数据。未从其他游戏客户端提取模型。

## 模型与材质

| 素材 | 原作者及来源 | 授权依据 | 采用内容 |
| --- | --- | --- | --- |
| City Builder Bits 1.0 | [Kay Lousberg](https://kaylousberg.com/) · [GitHub 固定版本](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0/tree/63976910ca04d16f0fc531b9c614244be8128713/addons/kaykit_city_builder_bits/Assets/obj) | [CC0 1.0](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0/blob/63976910ca04d16f0fc531b9c614244be8128713/LICENSE.txt) · [随包声明](licenses/KayKit-CC0.txt) | A 至 H 无底座建筑，共 8 个 OBJ 及 citybits_texture.png 色板 |
| Kenney 套件 | [Kenney](https://kenney.nl/) · [Hidencod 的 GLB 素材库](https://github.com/Hidencod/tge-assets/tree/910146fb1a9e598f9eafd3bf0fa6ef8294d5f693/packs) | [原模型及其 GLB 转换均为 CC0 1.0](https://github.com/Hidencod/tge-assets/blob/910146fb1a9e598f9eafd3bf0fa6ef8294d5f693/LICENSE) · [随包声明](licenses/Kenney-CC0.txt) | 商业建筑 8，工业建筑与设施 6，船舶 4，树木 6，城堡组件 6，起重机 1 |

Kenney 原作目录覆盖 [City Kit Commercial](https://kenney.nl/assets/city-kit-commercial)、[City Kit Industrial](https://kenney.nl/assets/city-kit-industrial)、[Watercraft Kit](https://kenney.nl/assets/watercraft-kit)、[Nature Kit](https://kenney.nl/assets/nature-kit)、[Castle Kit](https://kenney.nl/assets/castle-kit) 和 [Factory Kit](https://kenney.nl/assets/factory-kit)。

转换时将子节点变换合并，采样色板或读取材质颜色，调整玻璃、墙面、屋顶与树冠颜色，压暗基部。将颜色写入归一化顶点属性，焊接同属性顶点，剔除退化三角形，统一轴向、底部和高度。运行时按城镇功能、地势和街区排列实例。

## 地形输入

- **Aerial Ground Rock** 由 Rob Tuytel 创作，来自 [Poly Haven](https://polyhaven.com/a/aerial_ground_rock)，授权为 [CC0 1.0](https://polyhaven.com/license)。使用 [GitHub 上的 2048 × 2048 高度图](https://github.com/csreades/heightmap-studio/blob/703ca5b3775fca81aebd41b6c6fe1a9aa53add67/library/ph_aerial_ground_rock/height.png) 及[元数据](licenses/AerialGroundRock.json)。通过旋转、扭曲和多尺度重采样添加坡地细节，同一数据的高频部分用于近地纹理。
- **Farside Southern Highlands Crater Field** 来自 NASA/GSFC LOLA 团队（Smith 等）的 [LRO LOLA PDS 数据](https://pds-geosciences.wustl.edu/missions/lro/lola.htm)，随附[元数据](licenses/LOLA.json) 标为公有领域。取自 [GitHub 上的 512 × 512 高度图](https://github.com/csreades/heightmap-studio/blob/703ca5b3775fca81aebd41b6c6fe1a9aa53add67/library/nasa_lola_highlands/height.png)。将起伏细节重新投影并混合到山脊、岩台和丘陵。地图没有使用原始地理坐标。
- 上述两项均由 csreades 的 heightmap-studio 库整理。[仓库授权说明](https://github.com/csreades/heightmap-studio/blob/703ca5b3775fca81aebd41b6c6fe1a9aa53add67/LICENSE-NOTES.md) 单列了 library 目录中各素材的授权，[说明副本](licenses/Heightmaps-NOTES.md) 随包保存。只采用这两份图和来源信息，未采用该仓库的 PolyForm Noncommercial 项目代码。

## 运行库

预览附带 [Three.js r170](https://github.com/mrdoob/three.js/tree/r170) 的 [three.module.min.js](https://github.com/mrdoob/three.js/blob/r170/build/three.module.min.js) 与 [OrbitControls.js](https://github.com/mrdoob/three.js/blob/r170/examples/jsm/controls/OrbitControls.js)。© 2010–2024 three.js authors。[MIT 原文](licenses/Three-MIT.txt) 在随包文件和独立 HTML 中保留。再分发库或其重要部分时须保留版权与许可声明。游戏端通过 `import ... from 'three'` 使用宿主依赖。

## 本次新增与修改

未找到与三张虚构战区、200 km 边长、近海和指定城镇格局同时匹配的完整现成场景。现有素材用于主体模型、植被和地表起伏。为使各部分衔接，本次补做海陆轮廓、山系和河道布局、平整城址、路径、桥跨、栈台与细部组合、分区配色、海水着色及网页预览。以上第三方许可各自适用于对应素材。[CC0 1.0 全文](https://creativecommons.org/publicdomain/zero/1.0/legalcode) 可查阅。
