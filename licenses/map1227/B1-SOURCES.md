# B1 素材与归因

本轮新增的 forest-island.webp 由 M18 的 src/client/render/grove.ts 原生棕榈、阔叶树与竹丛模型生成。使用原模型的近景几何、顶点色及 sprigAtlas，按 14 米正交视野烘焙侧面与俯视两组，实际文件为 1024 × 512，25,566 字节。烘焙脚本在检查目录中。新增中景枝干和叶簇几何为本轮程序生成。没有引入外部模型或远程加载。

沿用 M18 D7 中的 Daniel Greenheck / EZ-Tree，固定提交 `dcf309bd86bd521083d9c70f01f2de45fdc7c457`，版权 © 2024 Daniel Greenheck。树预设、树生成器、叶片和草沿用 MIT 许可，许可原文及纹理说明见 D7-forest。Bark001 树皮由 ambientCG 的 Lennart Demes 创作，随同一版本的纹理声明用 CC0 1.0。复用 D7 图集上的橡树与白蜡俯视区作为中景枝梢纹理。D3 火山及礁石继续使用 M18 已有资源，随附该版的原始来源表。保留旧树冠贴图原文件，B1 不再加载它们。

## 本轮 GitHub 检索记录

下表列出八组实际检索词及最多三个返回的仓库短名。搜索结果仅用于筛选，本轮只沿用底稿已有资源。未引入 GPL、NC、ND 或许可不明的资产。

|检索词|返回短名|
|---|---|
|`ez-tree in:name user:dgreenheck license:mit`|ez-tree|
|`tree generator three.js license:mit`|ez-tree、THREE.Tree、SeedThree|
|`procedural foliage tree three.js license:mit`|polyplant、drusniel-procedural-valleys|
|`threejs forest instanced trees license:mit`|terrain-fog-three.js|
|`threejs tree billboard license:mit`|无命中|
|`oak tree gltf license:cc0-1.0`|无命中|
|`palm tree gltf license:cc0-1.0`|无命中|
|`bamboo gltf license:cc0-1.0`|无命中|

## 固定版本复核

以下为通过 GitHub 插件复核的上游文件与 Git Blob 标识。许可原文另附。D7 上次八组检索、原件哈希与署名见 D7-forest/SOURCES.md。

|上游文件|Git Blob|
|---|---|
|[LICENSE](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/LICENSE)|`d4d05f5e3ce7f9f87babc06fed2b4ea5c150de62`|
|[src/app/public/textures/LICENSE.md](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/LICENSE.md)|`c2999c1fc816832f8885f79af913911fc52e6fd4`|
|[src/lib/presets/oak_medium.json](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/presets/oak_medium.json)|`c2ba9e5cd8cbeda38f54e0dead56169b21262413`|
|[src/lib/presets/ash_medium.json](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/presets/ash_medium.json)|`e8c07e17a010ed7a65e4463e3986ba2f40f30067`|
|[src/lib/presets/bush_1.json](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/presets/bush_1.json)|`9bb29d8f5f1e12f28d0554ff88b1d0716d886c90`|
|[src/lib/tree.js](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/tree.js)|`8d726ee33f2495295522870f50a2ce060efddec2`|
|[src/app/public/textures/leaves/oak.png](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/leaves/oak.png)|`a4edc0a78b5af68ce0432b224584c94b49965c86`|
|[src/app/public/textures/leaves/ash.png](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/leaves/ash.png)|`528bde0619e1f8b635e5fe9f6aa7592b5b12fed2`|
|[src/app/public/models/grass.glb](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/models/grass.glb)|`dca3ca816e0366eec02c395d54417a45f84a5f71`|