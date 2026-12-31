# D7 · 植被来源与权利记录

素材均来自 Daniel Greenheck 维护的 [dgreenheck/ez-tree 固定版本](https://github.com/dgreenheck/ez-tree/tree/dcf309bd86bd521083d9c70f01f2de45fdc7c457)。Git 提交为 `dcf309bd86bd521083d9c70f01f2de45fdc7c457`，许可为 MIT，允许商用、修改与再分发，需保留版权和许可声明。[上游 LICENSE](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/LICENSE) 原文见 EZ-Tree-MIT.txt。上游 [纹理归属文件](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/LICENSE.md) 明确叶片适用仓库许可。草采用项目自带 grass.glb 及其中内嵌图，随仓库 MIT 授权。另取了同一提交的 [Bark001 色彩图](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/bark/Bark001_1K-JPG/Bark001_1K-JPG_Color.jpg)，原作 [ambientCG / Lennart Demes](https://ambientcg.com/view?id=Bark001)，依上游纹理归属表适用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，允许商用与修改。原图 LFS SHA-256 为 2a7e8c742aa0110057d7a3ff0e8ec193c26ef23b77bc778fb9258c0e41b29474，已验证。树皮压入叶片图集，调整亮度、UV 及顶点色。合并、分发时请一并保留本目录。

### 检索

1. `github dgreenheck ez-tree MIT oak presets` — 核对作者、MIT 正文与预设
2. `github ez-tree pine spruce leaf map` — 核对树生成器与分级接口
3. `github ez tree bush shrub texture` — 核对叶片授权与灌木预设
4. `github polyhaven fir_tree_01 zuujis-cc0` — Poly Haven 冷杉原件较重，未取用
5. `github island_tree_01 polyhaven CC0` — Poly Haven 岛屿树扫描原件较重，未取用
6. `github CC0 low poly nature kit Kenney trees` — Kenney 套件风格偏低模，未取用
7. `github CC0 grass gltf quaternius` — Quaternius 风格化植物合集，未取用
8. `github MIT three.js tree procedural forest leaves` — 比较程序树方案，仍选 EZ-Tree

除上述树皮外，下列为继续用 GitHub 目录树查找的具体词条，均对应上文同一作者、同一仓库、同一固定提交和 MIT 许可。已按 Git blob 哈希核对生成器、预设、草和许可证，并按 LFS 的 SHA-256 核对叶片原图。

| 查找词 | 固定文件 | Git blob |
| --- | --- | --- |
| oak_medium | [src/lib/presets/oak_medium.json](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/presets/oak_medium.json) | c2ba9e5cd8cbeda38f54e0dead56169b21262413 |
| pine_medium | [src/lib/presets/pine_medium.json](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/presets/pine_medium.json) | 34ff11a78e0ae5558a1b3f5cd888a4af95a73cf7 |
| aspen_medium | [src/lib/presets/aspen_medium.json](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/presets/aspen_medium.json) | eeb3497ce0b91382c096c5486984e65e57ff80fe |
| ash_medium | [src/lib/presets/ash_medium.json](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/presets/ash_medium.json) | e8c07e17a010ed7a65e4463e3986ba2f40f30067 |
| bush_1 | [src/lib/presets/bush_1.json](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/presets/bush_1.json) | 9bb29d8f5f1e12f28d0554ff88b1d0716d886c90 |
| models/grass.glb | [src/app/public/models/grass.glb](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/models/grass.glb) | dca3ca816e0366eec02c395d54417a45f84a5f71 |
| leaves/pine.png | [src/app/public/textures/leaves/pine.png](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/leaves/pine.png) | 0a9e2551d9231d69d8baa029146a3f0fa8be7813 |
| leaves/ash.png | [src/app/public/textures/leaves/ash.png](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/leaves/ash.png) | 528bde0619e1f8b635e5fe9f6aa7592b5b12fed2 |
| leaves/oak.png | [src/app/public/textures/leaves/oak.png](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/leaves/oak.png) | a4edc0a78b5af68ce0432b224584c94b49965c86 |
| leaves/aspen.png | [src/app/public/textures/leaves/aspen.png](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/leaves/aspen.png) | 221f12664e821ec72c6521feb2fe7d14ceae837e |
| textures/LICENSE.md | [src/app/public/textures/LICENSE.md](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/LICENSE.md) | c2999c1fc816832f8885f79af913911fc52e6fd4 |
| lib/tree.js | [src/lib/tree.js](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/tree.js) | 8d726ee33f2495295522870f50a2ce060efddec2 |

### 美术处理

- forms.glb 包含橡、松、白蜡、山杨四个树形与 bush_1 灌木。按固定预设种子生成，在同一骨架上按截面、枝条径向分段及叶片步长生成两套几何。近景三角面数分别为 5566、6140、8072、3064、6306，中景为 1554、744、1782、468、1134。草取自上游 Grass 的 6 个三角面，归一化高度并重绘顶点色。
- leaves1024/512.webp 包含四种叶片、草及树皮采样区。提取亮度层，按不同树种重设色调、根部遮蔽和叶冠亮度。crowns1024/512.webp 由上述近景模型从两个互成直角的侧向和一个俯向离线渲染。仅加载当前画质所需分辨率。
- GitHub 仅用于素材获取和许可溯源。运行时均为 Vite 静态资源，配合原离线打包器内联。原地图原生植被、旧模型文件及共享定义由底包保留。未把第三方库源码、原扫描大件或 M17 原包复制入交付。

