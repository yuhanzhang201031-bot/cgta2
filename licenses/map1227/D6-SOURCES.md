# D6 · 沿海都市外围素材记录

2026-12-27，普通 V175M17。所有入选材质均为 GitHub 上 zuujis-cc0 镜像的 Poly Haven 扫描素材。已按各仓库 README 和 [Poly Haven 许可](https://polyhaven.com/license) 核对 CC0 1.0，允许商用、修改与再分发。许可证原文见同目录 CC0-1.0.txt，取自 [固定提交的 LICENSE](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/LICENSE)。原图链接供审核，运行时只读包内贴图。

## GitHub 检索

在 zuujis-cc0 内按以下八组词搜索仓库，再核对仓库 README、分支、历史提交和 MANIFEST.tsv 中的 1K diffuse 贴图。只下载入选文件。每组列出最多八条仓库结果。

| 检索词 | 结果 |
| --- | --- |
| `grass CC0` | ambientcg-materials-grass |
| `stone CC0` | polyhaven-textures-stone、polyhaven-textures-stone-3、ambientcg-materials-paving-stones、polyhaven-textures-stone-5、polyhaven-textures-stone-2、polyhaven-textures-stone-4、ambientcg-materials-paving-stones-6、ambientcg-materials-paving-stones-3 |
| `sand CC0` | 无仓库名命中，随后在 ground-and-terrain 的固定清单中查到沿岸素材 |
| `ground-and-terrain` | polyhaven-textures-ground-and-terrain、polyhaven-textures-ground-and-terrain-3、polyhaven-textures-ground-and-terrain-5、polyhaven-textures-ground-and-terrain-2、polyhaven-textures-ground-and-terrain-4 |
| `asphalt` | ambientcg-materials-asphalt、ambientcg-materials-asphalt-2、ambientcg-materials-asphalt-3、polyhaven-textures-asphalt-and-bitumen |
| `materials-ground` | ambientcg-materials-ground、ambientcg-materials-ground-3、ambientcg-materials-ground-2、ambientcg-materials-ground-6、ambientcg-materials-ground-5、ambientcg-materials-ground-4 |
| `materials-rock` | ambientcg-materials-rock、ambientcg-materials-rocks、ambientcg-materials-rock-3、ambientcg-materials-rock-2、ambientcg-materials-rocks-2 |
| `materials-grass` | ambientcg-materials-grass |

## 分支与历史

| 仓库 | 分支 | 查阅的上一个提交 | 历史清单命中 |
| --- | --- | --- | --- |
| [zuujis-cc0/polyhaven-textures-ground-and-terrain-2](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2) | main | [1c74fefef87777b0d67b1b09120dc7611fa30458](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/1c74fefef87777b0d67b1b09120dc7611fa30458/MANIFEST.tsv) | 该历史清单未列当前入选图像的哈希 |
| [zuujis-cc0/polyhaven-textures-stone](https://github.com/zuujis-cc0/polyhaven-textures-stone) | main | [3849afe147a1e1f44a0751df655105fbba8ca6d4](https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/3849afe147a1e1f44a0751df655105fbba8ca6d4/MANIFEST.tsv) | 该历史清单未列当前入选图像的哈希 |
| [zuujis-cc0/polyhaven-textures-ground-and-terrain-3](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-3) | main | [52acf617201c8f4194081f7c10a6911ac3eeb762](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-3/blob/52acf617201c8f4194081f7c10a6911ac3eeb762/MANIFEST.tsv) | 该历史清单未列当前入选图像的哈希 |
| [zuujis-cc0/polyhaven-textures-ground-and-terrain-5](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5) | main | [d3b324f366ca45c14374fda94e721c8b26cd71e8](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/d3b324f366ca45c14374fda94e721c8b26cd71e8/MANIFEST.tsv) | sparse_grass |
| [zuujis-cc0/polyhaven-textures-ground-and-terrain](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain) | main | [a575a09767c97dd246ef5622edb2dc17d7251d87](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/a575a09767c97dd246ef5622edb2dc17d7251d87/MANIFEST.tsv) | 该历史清单未列当前入选图像的哈希 |
| [zuujis-cc0/polyhaven-textures-stone-3](https://github.com/zuujis-cc0/polyhaven-textures-stone-3) | main | [98c8218ea4748719aeafecd694dd1f80f050006e](https://github.com/zuujis-cc0/polyhaven-textures-stone-3/blob/98c8218ea4748719aeafecd694dd1f80f050006e/MANIFEST.tsv) | 该历史清单未列当前入选图像的哈希 |

## 贴图和作者

前六项用于本次候选，末两项仅记录筛选。保留原图明度信号，每项生成 1024 和 512 两档灰度 WebP。使用 Pillow 读取 1K JPG 并转为单通道，Lanczos 缩放，WebP quality 分别为 77 和 72，method 5。运行时在浏览器中归一化明度并合入一个六层 R8 纹理数组。农田形状、路侧遮罩和山谷颜色由现有地形、街道和程序着色确定，不含外部地图测绘数据。

### 1. farm_furrows  ·  Amal Kumar

农田行垄。Poly Haven，CC0 1.0。

- [原作者页面](https://polyhaven.com/a/farm_furrows) · [固定提交与作者记录](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/README.md) · [文件与 SHA-256 清单](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/MANIFEST.tsv)
- [1K 原图链接](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/farm_furrows/1k/farm_furrows_diff_1k.jpg)，717703 字节
- SHA-256 `991caba24cc555a968b98092bd0dd3a35da849e553012830062eab158c32bb22`，已逐文件核对

### 2. aerial_grass_rock  ·  Rob Tuytel

山脊明暗和远景草岩。Poly Haven，CC0 1.0。

- [原作者页面](https://polyhaven.com/a/aerial_grass_rock) · [固定提交与作者记录](https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/README.md) · [文件与 SHA-256 清单](https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/MANIFEST.tsv)
- [1K 原图链接](https://github.com/zuujis-cc0/polyhaven-textures-stone/blob/23c97006b0473a12d97188c5d9b05d098819091c/aerial_grass_rock/1k/aerial_grass_rock_diff_1k.jpg)，666655 字节
- SHA-256 `57b8041bfe0d0f01430e4dbaad45e7ddddf0a9fc97317f90dbc51f7b0d9e1b5d`，已逐文件核对

### 3. low_tide_rocks  ·  Dimitrios Savva

低潮带卵石。Poly Haven，CC0 1.0。

- [原作者页面](https://polyhaven.com/a/low_tide_rocks) · [固定提交与作者记录](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-3/blob/146ba9af3cfc0a3be8846abffc77104e1081dea6/README.md) · [文件与 SHA-256 清单](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-3/blob/146ba9af3cfc0a3be8846abffc77104e1081dea6/MANIFEST.tsv)
- [1K 原图链接](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-3/blob/146ba9af3cfc0a3be8846abffc77104e1081dea6/low_tide_rocks/1k/low_tide_rocks_diff_1k.jpg)，1237227 字节
- SHA-256 `a70c52ea4eac9c4f85504eb5619c3f7f57c890ee71c55715b2b9da4077157cac`，已逐文件核对

### 4. sparse_grass  ·  Amal Kumar

疏草、草甸和田埂。Poly Haven，CC0 1.0。

- [原作者页面](https://polyhaven.com/a/sparse_grass) · [固定提交与作者记录](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/README.md) · [文件与 SHA-256 清单](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/MANIFEST.tsv)
- [1K 原图链接](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-5/blob/de5ffb94a2343f8d51c740665d25cd77745146b7/sparse_grass/1k/sparse_grass_diff_1k.jpg)，955945 字节
- SHA-256 `ae94f2b34597b9108eefd88217f55eccaec6d6b382e858a478ee92df90e66617`，已逐文件核对

### 5. gravel_ground_01  ·  Rob Tuytel

路旁碎石和坡脚砾屑。Poly Haven，CC0 1.0。

- [原作者页面](https://polyhaven.com/a/gravel_ground_01) · [固定提交与作者记录](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/README.md) · [文件与 SHA-256 清单](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/MANIFEST.tsv)
- [1K 原图链接](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-2/blob/55bd14aa239c929c780783d4d0209498db53572c/gravel_ground_01/1k/gravel_ground_01_diff_1k.jpg)，954257 字节
- SHA-256 `c3a12b0e3a9399913158dd5cfa1d67ede066970acd1f99e5b89969ac13f89089`，已逐文件核对

### 6. aerial_beach_02  ·  Rob Tuytel

滩面纹理。Poly Haven，CC0 1.0。

- [原作者页面](https://polyhaven.com/a/aerial_beach_02) · [固定提交与作者记录](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/README.md) · [文件与 SHA-256 清单](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/MANIFEST.tsv)
- [1K 原图链接](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/aerial_beach_02/1k/aerial_beach_02_diff_1k.jpg)，309954 字节
- SHA-256 `51a1a52942598a31156d671dc931d8c700d8a1fdfb462ee186699e8ee4ed0c15`，已逐文件核对

### 7. leafy_grass  ·  Charlotte Baglioni

候选，叶片尺度不适合高空田块，未采用。Poly Haven，CC0 1.0。

- [原作者页面](https://polyhaven.com/a/leafy_grass) · [固定提交与作者记录](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-3/blob/146ba9af3cfc0a3be8846abffc77104e1081dea6/README.md) · [文件与 SHA-256 清单](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-3/blob/146ba9af3cfc0a3be8846abffc77104e1081dea6/MANIFEST.tsv)
- [1K 原图链接](https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain-3/blob/146ba9af3cfc0a3be8846abffc77104e1081dea6/leafy_grass/1k/leafy_grass_diff_1k.jpg)，1195394 字节
- SHA-256 `cfa40bc9d9417d1852db8753a8d5917f110c40101179f63543c382e39bc05e4a`，据该提交的清单登记

### 8. rock_face_03  ·  Dario Barresi, Rico Cilliers

候选，壁面方向性强，未采用。Poly Haven，CC0 1.0。

- [原作者页面](https://polyhaven.com/a/rock_face_03) · [固定提交与作者记录](https://github.com/zuujis-cc0/polyhaven-textures-stone-3/blob/25c513a021c6e5910cf0f544db27c226c33f5a85/README.md) · [文件与 SHA-256 清单](https://github.com/zuujis-cc0/polyhaven-textures-stone-3/blob/25c513a021c6e5910cf0f544db27c226c33f5a85/MANIFEST.tsv)
- [1K 原图链接](https://github.com/zuujis-cc0/polyhaven-textures-stone-3/blob/25c513a021c6e5910cf0f544db27c226c33f5a85/rock_face_03/1k/rock_face_03_diff_1k.jpg)，927082 字节
- SHA-256 `ea48e0e47ad42c8bd312476178b1248ec66f0eb19156a26a1c222f2a40caaf2d`，据该提交的清单登记
