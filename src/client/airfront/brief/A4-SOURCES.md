# A4 · 素材与出处

## 使用的素材

十个输入文件均采用 CC0 1.0，允许商用、修改与再分发。两份授权原文随包保存在 licenses 目录。每件上游原件保存在 build/input，文件链接固定至对应提交。sources.json 保存每个文件的下载地址、作者、仓库、提交、Git blob ID、SHA-256 和包内路径。

| 文件 | 作者 | 用途 |
| --- | --- | --- |
| [broadleaf_tree.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/broadleaf_tree.glb) | Kayque Rotondo | 阔叶树轮廓与树冠投影 |
| [broadleaf_tree_large.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/broadleaf_tree_large.glb) | Kayque Rotondo | 大冠乔木与细长杨树轮廓 |
| [bush_dark.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/bush_dark.glb) | Kayque Rotondo | 林下深色灌木 |
| [bush_green.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/bush_green.glb) | Kayque Rotondo | 林缘灌木 |
| [grass_tuft_green.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/grass_tuft_green.glb) | Kayque Rotondo | 路肩草叶网格 |
| [grass_tuft_dry.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/grass_tuft_dry.glb) | Kayque Rotondo | 枯草叶网格 |
| [pine_tree.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/pine_tree.glb) | Kayque Rotondo | 零星针叶树树冠 |
| [dry_ground_01_diff_1k.jpg](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/dry_ground_01/1k/dry_ground_01_diff_1k.jpg) | Rob Tuytel · [Poly Haven](https://polyhaven.com/a/dry_ground_01) | 土路、车辙与干燥地表亮度 |
| [farm_furrows_diff_1k.jpg](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/farm_furrows/1k/farm_furrows_diff_1k.jpg) | Amal Kumar · [Poly Haven](https://polyhaven.com/a/farm_furrows) | 耕土及麦田细部亮度 |
| [grass_ground_diff_1k.jpg](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/grass_ground/1k/grass_ground_diff_1k.jpg) | Charlotte Baglioni · [Poly Haven](https://polyhaven.com/a/grass_ground) | 草地和路肩纹理 |

### 植被

Kayque Rotondo（kayquer）的独立素材包 [Nature & Countryside Low Poly 3D Models](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/README.md)。[作者署名](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/CITATION.cff) · [CC0 原文](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/LICENSE) · [固定提交 b0a362a284ca48d5d4dd2e6036de2ac5468183c2](https://github.com/kayquer/nature-countryside-low-poly-3d-models/commit/b0a362a284ca48d5d4dd2e6036de2ac5468183c2)。

沿用模型局部坐标，根据原树冠三角形采样分布生成叶簇、枝条和树皮，按树种变化纵横比及叶色，制成带透明裁切的交叉面片和远景单面片。路肩两种草簇保留输入网格并调整姿态和色调。下载后逐个按 Git blob ID 与 GitHub 核验。

### 地表

三张漫反射贴图来自 Poly Haven，镜像由 zuujis-cc0 维护。[来源和作者表](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/README.md) · [校验清单](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/MANIFEST.tsv) · [CC0 原文](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/LICENSE) · [Poly Haven 许可](https://polyhaven.com/license) · [固定提交 55bd14aa239c929c780783d4d0209498db53572c](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/commit/55bd14aa239c929c780783d4d0209498db53572c)。

逐件采用清单中的 SHA-256 校验。地表根据贴图亮度、坡向、地块边界和植被落点，程序化生成整块地表的颜色与接触阴影。路面与自然地面共用连续网格。

## 检索记录

GitHub 仓库检索共 10 组。受限于检索结果范围，“未选用”指这个查询没有带来最终采用的文件。

| 检索词 | 选择结果 |
| --- | --- |
| [wheat field cc0 3d](https://github.com/search?type=repositories&q=wheat%20field%20cc0%203d) | 未选用 |
| [low poly trees cc0](https://github.com/search?type=repositories&q=low%20poly%20trees%20cc0) | 选用 Kayque Rotondo 的独立 CC0 郊野模型包 |
| [grass nature kit kenney](https://github.com/search?type=repositories&q=grass%20nature%20kit%20kenney) | 未选用 |
| [terrain textures cc0](https://github.com/search?type=repositories&q=terrain%20textures%20cc0) | 选用 Poly Haven 地表镜像第 2 组 |
| [dirt road texture cc0](https://github.com/search?type=repositories&q=dirt%20road%20texture%20cc0) | 未选用 |
| [low poly vegetation gltf](https://github.com/search?type=repositories&q=low%20poly%20vegetation%20gltf) | 未选用 |
| [farm crops wheat assets](https://github.com/search?type=repositories&q=farm%20crops%20wheat%20assets) | 未选用 |
| [forest trees quaternius](https://github.com/search?type=repositories&q=forest%20trees%20quaternius) | 未选用 |
| [grass texture polyhaven](https://github.com/search?type=repositories&q=grass%20texture%20polyhaven) | 未选用 |
| [ambientcg ground textures](https://github.com/search?type=repositories&q=ambientcg%20ground%20textures) | 命中 Blender 地形材质工具，未选用 |

针对完整的麦田和穗粒模型，另外检索以下 GitHub 页面。

- site:github.com cc0 wheat.glb wheat field wheat plants models crops grass game assets
- site:github.com wheat corn crops cc0 gltf farm kit kenney barley
- site:github.com wheat field Eastern Europe rolling landscape glb wheat crops meadow terrain CC0
- site:github.com wheat cc0 textures wheat stalk field royalty free ambientcg gltf

检索结果包含农场建筑、草垛和综合资产索引，未找到同时具有明确许可、适配视距、体积和比例的完整麦田或带穗麦秆。麦秆、穗粒、芒、草间小花与田地布局由本次编写的代码生成。所有地形和种植参数均属虚构美术构图。

两个选用仓库的分支检索均只返回 main，已查下一页。植被包另查[初始 34 件版本](https://github.com/kayquer/nature-countryside-low-poly-3d-models/commit/4cb6d2846dfb40289e69714462670ecd48c9adae)和[改名前的 65 件版本](https://github.com/kayquer/nature-countryside-low-poly-3d-models/commit/892f6c8dbf6e3c09181ab24521760a869ceac020)，采用改名后带英文文件名和署名的提交。地表镜像另查[最初的更新工作流提交](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/commit/1c74fefef87777b0d67b1b09120dc7611fa30458)，取实际包含贴图及清单的后续提交。

## 复核时使用的项目内容

对照左图由 V175M9 完整源码包内 src/client/ext/histmaps 的 steppe 精细档生成。右图沿用同一场景的天空节点、相机和雾色，仅加载本次候选 GLB。原景模块与天空来自用户的只读副本，仅在本机对照时调用。源包不收录原游戏文件。用于构建、渲染和校验的依赖由本机提供。
