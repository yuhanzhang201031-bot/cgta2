# D10 城市建筑美术来源 ｜ 地图重做 2026-12-27

本包仅新增 4 张 CC0 1.0 颜色图的两档离线编码，允许商业用途及改编。未引入第三方脚本、模型、音频或远端加载。CC0 文本见 https://creativecommons.org/publicdomain/zero/1.0/legalcode 。

## GitHub 八组检索

按实际检索词记录。空结果指当次 GitHub 仓库搜索未命中，不代表不存在相应资源。

1. `ambientcg-materials-facade org:zuujis-cc0`　命中包括 zuujis-cc0/ambientcg-materials-facade、zuujis-cc0/ambientcg-materials-facade-2
2. `ambientcg-materials-pavingstones org:zuujis-cc0`　无命中
3. `polyhaven-textures-concrete org:zuujis-cc0`　命中包括 zuujis-cc0/polyhaven-textures-concrete
4. `polyhaven-textures-roof org:zuujis-cc0`　无命中
5. `tree foliage texture CC0`　无命中
6. `low poly city CC0 urban street light`　无命中
7. `kit-cidade-lowpoly`　命中包括 kayquer/kit-cidade-lowpoly
8. `ez-tree user:dgreenheck`　命中包括 dgreenheck/ez-tree

## 核对的仓库与固定版本

- zuujis-cc0/ambientcg-materials-facade ｜ ambientCG（Lennart Demes） ｜ CC0 1.0 ｜ 采用三张日间窗墙。
  https://github.com/zuujis-cc0/ambientcg-materials-facade/tree/3379c73c79c241d52e3a25355356186125d53acc
- zuujis-cc0/ambientcg-materials-facade-2 ｜ ambientCG（Lennart Demes） ｜ CC0 1.0 ｜ 同类备选，未加入。
  https://github.com/zuujis-cc0/ambientcg-materials-facade-2/tree/978d1cb67eec327f9452531197acd0bba599a80a
- kayquer/kit-cidade-lowpoly ｜ kayquer（仓库发布者） ｜ CC0 1.0 ｜ 未引入卡通城市包，现有项目的路灯有位置、灯晕和地面光池，沿用原灯具。
  https://github.com/kayquer/kit-cidade-lowpoly/tree/7936e2e069c0dee5804eff67b023a3f982af415d
- dgreenheck/ez-tree ｜ Dan Greenheck ｜ MIT ｜ 未引入生成器、代码或示例，直接复用底稿 grove.ts 阔叶树和现有三档细节。
  https://github.com/dgreenheck/ez-tree/tree/dcf309bd86bd521083d9c70f01f2de45fdc7c457
- zuujis-cc0/polyhaven-textures-concrete ｜ Dario Barresi、Dimitrios Savva（Brushed Concrete） ｜ CC0 1.0 ｜ 采用一张做屋面设备平台与人行道。
  https://github.com/zuujis-cc0/polyhaven-textures-concrete/tree/aec5170acc4bcfe672a09f5103e2bb5f016db73d

## 实际入包文件

镜像 zuujis-cc0 的 README 逐项标明原作者和原站。下列固定版本的文件已与镜像清单 SHA-256 逐一比对。下载时仅取候选颜色图。原始 1K JPEG 和未采用的文件都不随包交付。

### Facade006
- 用途为玻璃幕墙，ambientCG（Lennart Demes），CC0 1.0。
- 原站 https://ambientcg.com/a/Facade006
- 许可 https://docs.ambientcg.com/license/
- 固定文件 https://raw.githubusercontent.com/zuujis-cc0/ambientcg-materials-facade/3379c73c79c241d52e3a25355356186125d53acc/Facade006/1K-JPG/Facade006_1K-JPG_Color.jpg
- 输入 SHA-256 `a170d5d73cd4977fefa276bb85d2a14147db0abe6022dd13afddb09f1abc3c00`

### Facade019A
- 用途为裙楼与框架式塔楼，ambientCG（Lennart Demes），CC0 1.0。
- 原站 https://ambientcg.com/a/Facade019A
- 许可 https://docs.ambientcg.com/license/
- 固定文件 https://raw.githubusercontent.com/zuujis-cc0/ambientcg-materials-facade/3379c73c79c241d52e3a25355356186125d53acc/Facade019A/1K-JPG/Facade019A_1K-JPG_Color.jpg
- 输入 SHA-256 `e61e0e892037ae18b8ec5fbf4da9d8a5990bce9c1b8914bc02aaaf3bcca66196`

### Facade021A
- 用途为竖向窄窗带，ambientCG（Lennart Demes），CC0 1.0。
- 原站 https://ambientcg.com/a/Facade021A
- 许可 https://docs.ambientcg.com/license/
- 固定文件 https://raw.githubusercontent.com/zuujis-cc0/ambientcg-materials-facade/3379c73c79c241d52e3a25355356186125d53acc/Facade021A/1K-JPG/Facade021A_1K-JPG_Color.jpg
- 输入 SHA-256 `709cc0177b55cfe9766f8904790ff2c7b031e5423a19132fc727176ec33e73ff`

### brushed_concrete
- 用途为屋面与街沿，Dario Barresi、Dimitrios Savva（Brushed Concrete），CC0 1.0。
- 原站 https://polyhaven.com/a/brushed_concrete
- 许可 https://polyhaven.com/license
- 固定文件 https://raw.githubusercontent.com/zuujis-cc0/polyhaven-textures-concrete/aec5170acc4bcfe672a09f5103e2bb5f016db73d/brushed_concrete/1k/brushed_concrete_diff_1k.jpg
- 输入 SHA-256 `4054ed6eb65cd063356ffb4a88706b7d7b78c5435051c48bf0ee64290f04bc8c`

## 加工与复用

颜色图按原色 RGB 用 Lanczos 缩为 512，另保留 1024 原分辨率。Pillow WebP quality 82、method 6，两档作为 data URL 封装在 cityTextures.ts。运行时按画质选择一档解码。webp.json 按纹理列出两档的边长、字节数与 SHA-256。

塔楼、街铺、原有灯具和树木沿用这份底稿的 metroArt.ts、env.ts、grove.ts。新增结构仅为接入已有楼型、位置与路径所需的显示几何，包括屋面设备、裙楼饰带、路边铺面和灯柱饰件。没有引用无许可证素材。

