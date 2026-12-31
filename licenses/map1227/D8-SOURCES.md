# D8 岩石、悬崖和碎石的素材记录

2026-12-27 地图批次。使用 Poly Haven 发布的四套 CC0 1.0 扫描，允许商业使用、修改和再分发。下载渠道为 GitHub 组织 zuujis-cc0 的非官方镜像。作者按镜像 README 的原始来源署名。许可证适用于素材。

- [Poly Haven 授权声明](https://polyhaven.com/license)
- [CC0 1.0 通用公共领域贡献声明全文](https://creativecommons.org/publicdomain/zero/1.0/legalcode)

## 实际采用

- [namaqualand_boulder_04](https://polyhaven.com/a/namaqualand_boulder_04)，Jenelle van Heerden。[固定提交的扫描文件](https://github.com/zuujis-cc0/polyhaven-models-nature-3/tree/954e2f5d40b12fe0221e61f7bf066b8403bca296/namaqualand_boulder_04/1k) · [作者及许可](https://github.com/zuujis-cc0/polyhaven-models-nature-3/blob/954e2f5d40b12fe0221e61f7bf066b8403bca296/README.md)
- [namaqualand_cliff_01](https://polyhaven.com/a/namaqualand_cliff_01)，Jenelle van Heerden、Rico Cilliers。[固定提交的扫描文件](https://github.com/zuujis-cc0/polyhaven-models-nature-3/tree/954e2f5d40b12fe0221e61f7bf066b8403bca296/namaqualand_cliff_01/1k) · [作者及许可](https://github.com/zuujis-cc0/polyhaven-models-nature-3/blob/954e2f5d40b12fe0221e61f7bf066b8403bca296/README.md)
- [rock_07](https://polyhaven.com/a/rock_07)，Jenelle van Heerden。[固定提交的扫描文件](https://github.com/zuujis-cc0/polyhaven-models-nature-5/tree/5a7479b151be60729601d99b05d989fd6b8006aa/rock_07/1k) · [作者及许可](https://github.com/zuujis-cc0/polyhaven-models-nature-5/blob/5a7479b151be60729601d99b05d989fd6b8006aa/README.md)
- [rock_09](https://polyhaven.com/a/rock_09)，Jenelle van Heerden。[固定提交的扫描文件](https://github.com/zuujis-cc0/polyhaven-models-nature-5/tree/5a7479b151be60729601d99b05d989fd6b8006aa/rock_09/1k) · [作者及许可](https://github.com/zuujis-cc0/polyhaven-models-nature-5/blob/5a7479b151be60729601d99b05d989fd6b8006aa/README.md)

原始 glTF、二进制网格、漫反射和 OpenGL 法线按下列清单逐个下载并核对 SHA-256。没有整仓克隆。将扫描居中、统一尺度，悬崖向坡面旋转并收低开口边界，烘入底部明暗。网格经项目依赖 meshoptimizer 1.1.1 减面。近、中档保留 UV，远档按扫描反照率采样顶点色。WebP 高档 1024，低档 512。未打包原件、工具或新增第三方运行时。运行时只读取本地 GLB。

## GitHub 固定清单检索

检索范围为以下 GitHub 仓库的 MANIFEST.tsv，匹配 1k 目录中的 glTF 文件路径。先按任务单的八组检索词查找，再用两组独立小石补充。第二列列出实际命中项。

- [zuujis-cc0/polyhaven-models-nature-3](https://github.com/zuujis-cc0/polyhaven-models-nature-3/blob/954e2f5d40b12fe0221e61f7bf066b8403bca296/MANIFEST.tsv) · `954e2f5d40b12fe0221e61f7bf066b8403bca296`
- [zuujis-cc0/polyhaven-models-nature-5](https://github.com/zuujis-cc0/polyhaven-models-nature-5/blob/5a7479b151be60729601d99b05d989fd6b8006aa/MANIFEST.tsv) · `5a7479b151be60729601d99b05d989fd6b8006aa`
- [zuujis-cc0/polyhaven-models-nature](https://github.com/zuujis-cc0/polyhaven-models-nature/blob/5ee24cbc9ecffd4b83c6ef56191fc839acadd397/MANIFEST.tsv) · `5ee24cbc9ecffd4b83c6ef56191fc839acadd397`

| 检索词 | 命中 |
| --- | --- |
| `boulder_01` | boulder_01 |
| `coast_rocks` | coast_rocks_01、coast_rocks_02、coast_rocks_03、coast_rocks_05 |
| `coast_land_rocks` | coast_land_rocks_02、coast_land_rocks_03、coast_land_rocks_04 |
| `coastal_cliff` | coastal_cliff_01、coastal_cliff_02、coastal_cliff_04 |
| `namaqualand_boulder` | namaqualand_boulder_02、namaqualand_boulder_03、namaqualand_boulder_04、namaqualand_boulder_05、namaqualand_boulder_06、namaqualand_boulders_01 |
| `namaqualand_cliff` | namaqualand_cliff_01、namaqualand_cliff_02 |
| `rock_face` | rock_face_01、rock_face_02 |
| `rock_moss_set` | rock_moss_set_01、rock_moss_set_02 |
| `rock_07` | rock_07 |
| `rock_09` | rock_09 |

海岸整段扫描的原始 .bin 多为数十 MB。为控制共享预算，选择可旋转复用的闭合巨石、悬崖表面和两种碎石，保留三个层级的不同轮廓。查得符合授权的扫描，无需另起原创模型。

## 下载文件校验

| 相对路径 | 字节 | SHA-256 |
| --- | ---: | --- |
| namaqualand_boulder_04/1k/namaqualand_boulder_04.bin | 1319676 | `99ba28ddc8da9ba24e1a419e69ed05f14c4b483bf06268a8a77495545985318a` |
| namaqualand_boulder_04/1k/namaqualand_boulder_04_1k.gltf | 2818 | `04c858a3bdb22873efa988633e0c0d9d1468055f34c94d47742f75165a192078` |
| namaqualand_boulder_04/1k/textures/namaqualand_boulder_04_diff_1k.jpg | 886013 | `1673e031ebcf5015206fec10bec676e55b049705b01fcef6bb2b2fb79e8de54c` |
| namaqualand_boulder_04/1k/textures/namaqualand_boulder_04_nor_gl_1k.jpg | 906782 | `a7042070d6e369c80d818b7e787b977bf84c1f78b0c83e3ecf690ac2fa17d291` |
| namaqualand_cliff_01/1k/namaqualand_cliff_01.bin | 2179752 | `401ecb3bcd3cdb655fa971a3db3a460055911fb35a3b18eaaeae0d860358ddda` |
| namaqualand_cliff_01/1k/namaqualand_cliff_01_1k.gltf | 2848 | `cd225f3d1e088bd358fe5c426963d335eda9d8b78f084c555abf809b32b8cc85` |
| namaqualand_cliff_01/1k/textures/namaqualand_cliff_01_diff_1k.jpg | 702723 | `188303dfc45530c2ed4d73be4b3c4fb3257c5fdbae9bc32a60af3688bf58162d` |
| namaqualand_cliff_01/1k/textures/namaqualand_cliff_01_nor_gl_1k.jpg | 975864 | `0a7f41c277c963a4300a83fe63adf2f7b74642e6285ea7c7db159b8e9a184a4d` |
| rock_07/1k/rock_07.bin | 468936 | `e4a532a6d6cf4a08c288f501b790f32cba0528136a29959ce774c3cd39369e7e` |
| rock_07/1k/rock_07_1k.gltf | 2979 | `efcc2dcaa133ff8ad5c865dc2135772e8f5dbc83fa38db2ee2cf25382436b6e6` |
| rock_07/1k/textures/rock_07_diff_1k.jpg | 635452 | `8ff1965aa1664cc4abcc0131c44ee2b97ab14d6e131d7a51429ff261eeb101c8` |
| rock_07/1k/textures/rock_07_nor_gl_1k.jpg | 766986 | `57cb2210951aeb376164fce5f7c65f03e5599def04873b56cad0f173c275d78d` |
| rock_09/1k/rock_09.bin | 286592 | `780c37d6fc11ca3a01c3763535ef883908b6007271a46bd446d2289ded820751` |
| rock_09/1k/rock_09_1k.gltf | 2745 | `636e57eb0090889627da18edaec202ff9f65f83101b94f91b7da4d21dc080ab9` |
| rock_09/1k/textures/rock_09_diff_1k.jpg | 595103 | `afb7ae5ae82238d304aba589391ac6bc87f7cf1dbfe50980c21f762cfdd87efd` |
| rock_09/1k/textures/rock_09_nor_gl_1k.jpg | 757031 | `2195b5c7da3a23af2a5f93dbb20f38bc069028509b106397bc8d2aee0bc55729` |

