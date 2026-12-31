# 潮栖港　来源、许可与修改台账

## 现场照片仅作观察

先查看以下公开图片，再设计虚构岸线的视觉关系。照片均未作为贴图、图库附件、天空盒或训练输入，不按实景复刻布局。未取得再分发授权。

1. [葡萄牙 Praia da Marinha 海滩，Getty Images 检索页](https://www.gettyimages.com/photos/praia-da-marinha)。图片结果标题为 “Praia da Marinha - Beautiful Beach Marinha in Algarve, Portugal”，Simon Dannhauer，2015 年 6 月。观察赭石岩层、浅湾水色与湿沙。检索工具未给出单张图的持久详情链接。
2. [法国 Cassis 民港，AOL 文章](https://www.aol.com/articles/14-charming-small-towns-visit-230000000.html) 和 [对应照片](https://hermes.media.static.aol.com/media/2026/09/20/a1e04bac-12f5-3366-9dd4-87e42e86b5f0/0c055b40-6669-4c11-8eec-2ebd9dc5b1e1.jpg)。观察檐口、遮阳棚、驳岸与小艇的尺度关系。图源没有提供可核验作者。
3. [Angra do Heroísmo 港湾](https://azimute1.visit-azores.info/en/) 和 [对应照片](https://azimute1.visit-azores.info/data/Imgs/OriginalPhoto/15965/1596553/1596553429/azimute-1-t2-moderno-centro-historico-angra-angra-do-heroismo-img-7.JPEG)。观察坡地街区的瓦顶与层次。图源没有提供可核验作者。

## 实际交付的开放资产

[Poly Haven 的资产许可](https://polyhaven.com/license) 为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。允许复制、修改、商用和再分发原资产及其衍生品，不要求署名。此处保留作者与来源。网站图片、文字、标志不在此授权推断内。各条固定的是资产 API 的 files_hash 和实取原件散列，Poly Haven 没有相应的 Git 提交。

只嵌入 6 套模型的选定网格与 13 张原始 1K 漫反射 JPEG。未带入原模型完整集合、专有街景或游戏拆包。模型以 meshoptimizer 简化，保留位置、法线、UV 和三角索引。视觉材料在着色器中修改，原 JPEG 字节未改。

|类别|官方条目|作者及职责|固定修订 files_hash|处理|
|---|---|---|---|---|
|模型|[Coastal Cliff 01](https://polyhaven.com/a/coastal_cliff_01)|Rob Tuytel (Photography, processing), Rico Cilliers (cleanup)|`97e7ffd6293c2d99d6eae2d9ae50ed7b17f66af4`|截取原网格，制两档，折回边沿，调岩色与盐白层|
|模型|[Coastal Cliff 02](https://polyhaven.com/a/coastal_cliff_02)|Rob Tuytel (All)|`e7023dcb232d9a61fe2a7dadea40fc91a3299a1f`|取 LOD0 后制两档，折回边沿，补褐白层次|
|模型|[Coast Rocks 03](https://polyhaven.com/a/coast_rocks_03)|Rob Tuytel (Photography, processing), Rico Cilliers (cleanup)|`06b4da9b5b7d38519541cc97dca09141e4c1df98`|双档简化，压低扫描边缘，随潮带散置|
|模型|[Modular Wooden Pier](https://polyhaven.com/a/modular_wooden_pier)|Rico Cilliers (All)|`219aafe4dfbcc2ebac731ae205bebfd5837c6138`|只取 section 01 的木板和桩，双档简化，沿岸组装|
|模型|[Wooden Crate 02](https://polyhaven.com/a/wooden_crate_02)|James Ray Cock (modeling), Jurita Burger (graphic design)|`2733eca1a1c1aaa3b4be262939692a4c02a9315a`|只取 crate，双档简化，堆放在栈桥口|
|模型|[Wooden Barrels 01](https://polyhaven.com/a/wooden_barrels_01)|James Ray Cock (All)|`fb7a0e11ec57aaef718bc90c26fa626a65cf9f30`|只取 barrel01，双档简化，置于石岸|
|材质|[Coast Sand 02](https://polyhaven.com/a/coast_sand_02)|Rob Tuytel (All)|`f0a2615f231cff3567d9a4239c4a6070181a304a`|潮带沙砾，叠湿色和泡沫|
|材质|[Old Sandstone 02](https://polyhaven.com/a/old_sandstone_02)|Dimitrios Savva (All)|`a336dea63c883feba28f6b0ca94a8795b6b8ed80`|坡面基岩，叠侵蚀与盐白层|
|材质|[Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock)|Rob Tuytel (All)|`d610669c24e20d7c2effc4c116c718176f5b044a`|山坡草石，调色并依坡度混合|
|材质|[Grey Plaster 02](https://polyhaven.com/a/grey_plaster_02)|Rob Tuytel (All)|`71f56e46aa453868d2b2c9896d199f230d80ebac`|外墙灰泥，地基与路面，缩放调色|
|材质|[Clay Roof Tiles 02](https://polyhaven.com/a/clay_roof_tiles_02)|Amal Kumar (All)|`a9f30dc8f73f248bfbaeed2325690422c5c8dd1d`|坡屋瓦顶，空间投影调色|
|材质|[Cobblestone Floor 03](https://polyhaven.com/a/cobblestone_floor_03)|Rob Tuytel (All)|`1245575829b7b814bb94635b25337ec56d3cde7b`|岸街、路缘及坡地小径，投影调色|

## 运行组件及构建工具

|项目|作者|固定 Git 提交|许可及用途|
|---|---|---|---|
|three 0.170.0|three.js authors|[beab9e845f9e5ae11d648f55b24a0e910b56a85a](https://github.com/mrdoob/three.js/commit/beab9e845f9e5ae11d648f55b24a0e910b56a85a)|MIT，独立浏览器渲染，打包成 IIFE，随包保留 MIT 文本|
|meshoptimizer 0.23.0|Arseny Kapoulkine|[3e9d1ff3135794f519f3237515277c8d9a3fd3f2](https://github.com/zeux/meshoptimizer/commit/3e9d1ff3135794f519f3237515277c8d9a3fd3f2)|MIT，仅制作两档网格，运行时未嵌入|
|esbuild 0.24.2|Evan Wallace|[745abd9f0c06f73ca40fbe198546a9bc36c23b81](https://github.com/evanw/esbuild/commit/745abd9f0c06f73ca40fbe198546a9bc36c23b81)|MIT，离线编译和压缩，运行时未嵌入|

MIT 代码再分发时须保留版权和许可声明。新增组件未引入 GPL 代码或 GPL 素材，因这些组件不产生 GPL 公开源码义务。若后续与另有 GPL 条件的代码结合或分发，应另行核查兼容性、对应源码与许可证义务。

## 用户提供的视觉基准与原创范围

Wings-of-Peace-Merged-Source.zip v0 的 SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。原库条目为 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`。具体文件及散列见 licenses/source.json。只提取了 dev/two-islands-500 的地形、天空、水面、光色和噪声数学片段。没有运行原程序、接入游戏或编辑源包。用户原包的权利归原权利人，未获整体公开再许可的证据，本包只供用户内部独立审看。

港镇立面、瓦顶体块、民用小艇、岸街、树冠、贴地小石、海水、光影、交互和样板组合均为本轮在此独立目录的制作。植物、店牌与标记由几何或画布生成。未嵌入第三方字体文件。图库使用 Noto Sans CJK SC 字体子集，SIL Open Font License 1.1。

## 25 个使用原件的固定记录

逐项列出原文件直链、字节数及 SHA-256。源码包内 licenses/assets.json 另含官方 MD5 和实际两档三角形数。

### coastal_cliff_01

- [coastal_cliff_01_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/coastal_cliff_01/coastal_cliff_01_1k.gltf)　2825 B　`2e6bb1f77965b314208b309ac89b94b8148c6a08ee6c9808cd71455e5475602d`
- [coastal_cliff_01_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/coastal_cliff_01/coastal_cliff_01_diff_1k.jpg)　699457 B　`6c9626fdb5550ba260b195638c8c89053faedc22005f4ca94d3be5df72ae525a`
- [coastal_cliff_01.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/8k/coastal_cliff_01/coastal_cliff_01.bin)　13179840 B　`6833dfaf75e0d039e64bc09ad642c4be3361739f20048af32ad50fd8e6471a65`

### coastal_cliff_02

- [coastal_cliff_02_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/coastal_cliff_02/coastal_cliff_02_1k.gltf)　3220 B　`022e2df3da198ad294be18d322f09881bc0ad90b108d88ff638fa4a3fafb033f`
- [coastal_cliff_02.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/8k/coastal_cliff_02/coastal_cliff_02.bin)　26773008 B　`6717f1e620f71d2085a06be3ecc46c457d99780e4e3c9518f7d4ce55982b8fa7`
- [coastal_cliff_02_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/coastal_cliff_02/coastal_cliff_02_diff_1k.jpg)　759723 B　`a84ddc407fd82d9218e10241a0ffa5d040a3a1ba8599659f743e568b7ed9cc4b`

### coast_rocks_03

- [coast_rocks_03_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/coast_rocks_03/coast_rocks_03_1k.gltf)　2811 B　`50a6df79bc54a54019b818d2a3d831da40dad09519658259236e0ea1b191d8e5`
- [coast_rocks_03_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/coast_rocks_03/coast_rocks_03_diff_1k.jpg)　642256 B　`7b981c31e476d4a702c042087edd6dd319b3a3e31179ef81e9e7e8d6b75d873f`
- [coast_rocks_03.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/8k/coast_rocks_03/coast_rocks_03.bin)　23052416 B　`3936cfa8f679c237a1d9479a471c5008a219e7803aba142f2748ce6dbec54ca5`

### modular_wooden_pier

- [modular_wooden_pier_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/modular_wooden_pier/modular_wooden_pier_1k.gltf)　21127 B　`eeea9853deb63e43510f8d9d6af21963c88adab77e17ccac9f9b8d3a7d34a923`
- [modular_wooden_pier.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/8k/modular_wooden_pier/modular_wooden_pier.bin)　2651092 B　`6ec10b84aaaa02800b095850fc92cf850632e5becd76698dc6609f40f05e1b60`
- [modular_wooden_pier_planks_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/modular_wooden_pier/modular_wooden_pier_planks_diff_1k.jpg)　764066 B　`2670a7eae2a3104e8537e61d90a8d8b169c7eb0f69b51622bec10e9472dc4573`
- [modular_wooden_pier_poles_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/modular_wooden_pier/modular_wooden_pier_poles_diff_1k.jpg)　836152 B　`da9e017b41e052d5e47558bb98e61b577f66e9d44eb2d26dc9b085e317bede9e`

### wooden_crate_02

- [wooden_crate_02_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/wooden_crate_02/wooden_crate_02_1k.gltf)　4150 B　`e90985d317664668988cb95ce707784c94ab0ccc6d13c980ca789fa69a5cf7b6`
- [wooden_crate_02_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/wooden_crate_02/wooden_crate_02_diff_1k.jpg)　716110 B　`a6e57123110d2899af9493c22b1918174f1c96c707e7126ac67738d98ee10c07`
- [wooden_crate_02.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/8k/wooden_crate_02/wooden_crate_02.bin)　150064 B　`e68e272641f704e5241e4108894f0b97363d511944db8b991a48787d0160ea5e`

### wooden_barrels_01

- [wooden_barrels_01_1k.gltf](https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/wooden_barrels_01/wooden_barrels_01_1k.gltf)　31017 B　`ff785e2150198c4cdb3cc74e532b02ce9574d6a7fc3606f5801fcbf68e3136af`
- [wooden_barrels_01.bin](https://dl.polyhaven.org/file/ph-assets/Models/gltf/8k/wooden_barrels_01/wooden_barrels_01.bin)　1243556 B　`7de8294b07ecb6bd57ea3542760fa45bbefc296a47dd044723eb599ffc56084f`
- [wooden_barrels_01_barrel01_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/wooden_barrels_01/wooden_barrels_01_barrel01_diff_1k.jpg)　605063 B　`639e616e8d69acaadbf69725bb3d13f07a28fdff6c6b15e1d7f0574336564c72`

### coast_sand_02

- [coast_sand_02_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_02/coast_sand_02_diff_1k.jpg)　923953 B　`6854bc49936d7b2971b579095c21342ad2c8fd1495aa3382b840335202964f53`

### old_sandstone_02

- [old_sandstone_02_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/old_sandstone_02/old_sandstone_02_diff_1k.jpg)　747284 B　`a58111224570bb33eba3c348bc7e3207255b5efb07f9cf274209c56b71d6825c`

### aerial_grass_rock

- [aerial_grass_rock_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/aerial_grass_rock/aerial_grass_rock_diff_1k.jpg)　666655 B　`57b8041bfe0d0f01430e4dbaad45e7ddddf0a9fc97317f90dbc51f7b0d9e1b5d`

### grey_plaster_02

- [grey_plaster_02_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/grey_plaster_02/grey_plaster_02_diff_1k.jpg)　772312 B　`c455b6513a37908480eedd59f697719649aca97d3c76525718a77d7d600e2d22`

### clay_roof_tiles_02

- [clay_roof_tiles_02_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clay_roof_tiles_02/clay_roof_tiles_02_diff_1k.jpg)　903929 B　`227a062b38b170e02c27eaa513dae45dc8bc893a62cbd8d0c08e2c32b381fc25`

### cobblestone_floor_03

- [cobblestone_floor_03_diff_1k.jpg](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cobblestone_floor_03/cobblestone_floor_03_diff_1k.jpg)　531203 B　`16d707beaa30a62c2d7338d00bdb393213a25ec55d96322c228195a69d2fb0ea`
