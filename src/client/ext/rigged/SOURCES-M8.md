# M8 来源与许可

## 项目原件

使用项目方交给本任务的 Wings-of-Peace-V175M9-Source.zip 完整包。SHA-256 为 178fcd8c33a564d9b519d297cb6fe484096da92c4fa15e1d33198c890cd1f6b1。开工时 3-最新源码 下有同号 Source.zip、Web-Source.zip 和 Offline.zip，未见 Part1of4 到 Part4of4。采用第一项的独立副本，已核对哈希和 ZIP CRC。

四机均取自 wings-of-peace/src/client/ext/pacificair/ 下的 models 和 lod。作者与来源按同目录 SOURCES.md 和 GLB 的 asset.copyright 保留。项目 A8 署名 OpenAI Codex。沿用四架飞机局部外皮、舱罩、原顶点颜色和内嵌 JPEG 图集。图集在各档原样保留，未另取游戏资产。M8 新增的轮组、轮罩、边缘封片、外观接缝、局部分色与尾钩为本任务制作。项目新增内容的对外许可由项目权利人决定。

| 既有依赖 | 作者 | 固定版本与许可证 |
| --- | --- | --- |
| A8 使用的几何工具 Muster | Kenton Wang，Muster project | [7d2fa86ebc3b999eaf085831cdcd5dccefea63d4](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4) · [MIT](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/LICENSE) · [随包原文](licenses/Muster-MIT.txt) |
| A8 生成工具 three.js r180 | three.js authors | [0af9729d0c143a86a1d725d6e2c3ad83301f3f34](https://github.com/mrdoob/three.js/commit/0af9729d0c143a86a1d725d6e2c3ad83301f3f34) · [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE) · [随包原文](licenses/Three-MIT.txt) |

已核对两份上游许可。MIT 范围依照上游声明。包内没有新增第三方网格或 GPL 素材。

## GitHub 检索记录

[search.json](search.json) 记录逐条搜索词、该次返回的结果链接或条数、分支名与旧提交链接。仓库搜索、文件搜索和提交搜索均只代表当时返回的有限结果。提交按作者时间从早到晚检索，每组至多 10 条。

- 整机检索覆盖 Mitsubishi A6M、A6M5、Yokosuka D4Y、D4Y2 Suisei、Nakajima B6N、B6N2 Tenzan、Mitsubishi G4M、G4M2 Betty、日系二战 Blender 模型、Zero glTF 和 low poly warbirds。
- 文件检索覆盖四个同名 GLB，以及 A6M5.blend、D4Y2.obj、B6N2.fbx、G4M2.dae。另查 A6M5 landing gear、D4Y2 canopy、B6N2 wing fold、G4M2 rudder。结果包括资料页、游戏数据和模组，未查到可确认为独立授权、对应型号且可商改的补件。
- [Muster 固定版本](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4) 的机型检索中，A6M 命中路线图，B6N 命中依赖锁文件，D4Y 和 G4M 没有命中。仅保留项目已有的依赖声明。
- [uran247 的 1-17](https://github.com/uran247/voxel-planes-datapack/blob/1-17/README.md) 和 [1-19-4](https://github.com/uran247/voxel-planes-datapack/blob/1-19-4/README.md) 均为游戏数据包。检查了早期 [A6M5](https://github.com/uran247/voxel-planes-datapack/commit/7dc3772ad2134a65dcc4059df0c6aa41dc5b1cc7) 和 [D4Y2](https://github.com/uran247/voxel-planes-datapack/commit/622f0a28541f55e59b611506ad4cdbdf4570249d) 提交记录，排除。
- [waldher 的 feat/corsair-zero-aircraft](https://github.com/waldher/pacific-skies/blob/feat/corsair-zero-aircraft/README.md) 是游戏分支。其他涉及游戏、模组、抓取数据的结果也排除。未提取这些项目的资源。

## 外形核对链接

仅作外观参考，未分发照片。姿态数值均为游戏美术估计。

- A6M5 使用固定翼尖。[史密森学会藏品](https://www.si.edu/object/nasm_A19600335000) · [五二型照片及说明](https://www.jetphotos.com/photo/9395654)
- D4Y2 使用固定翼。[D4Y 图库](https://commons.wikimedia.org/wiki/Yokosuka_D4Y) · [Profile Publications，第 5 页](https://www.gruppofalchi.com/files/Profile-Publications-Aircraft-241---Aichi-D3A-Yokosuka-D4Y.pdf#page=5)
- B6N2 设外翼折起的美术姿态。[史密森学会藏品](https://www.si.edu/object/nasm_A19810429000) · [澳大利亚战争纪念馆照片](https://www.awm.gov.au/collection/AC0179) · [机翼折叠图册索引](https://www.largescaleplanes.com/reference/details.php?title=1173)
- G4M2 采用双侧轮罩、固定前舱玻璃。[澳大利亚战争纪念馆照片](https://www.awm.gov.au/collection/C62297)
