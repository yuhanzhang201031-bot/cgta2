# E10 来源、许可与检索记录

## 采用项

|内容|作者与来源|许可、附加义务与处理|
|---|---|---|
|原游戏外观与接口|用户提供的《和平之翼》v0，原项目作者依随附署名。来源为 `Wings-of-Peace-Merged-Source.zip` 内的 `src/client/render/`。|仅用于用户授权的项目改动和本地验证。原资产、版权及许可继续有效，不另授第三方分发权。没有打包原版实现或整站。差异中只保留定位所需上下文。|
|新涂层、折边、舷侧装饰、窗框、玻璃和简化几何|E10 为本项目原创，代码位于本目录 `coat.ts`、`paint.ts`、`glazing.ts`。无第三方模型 URL。|无新增第三方模型许可或署名要求。由项目所有者决定本项目的分发条款。|
|Three.js 0.186.1|Three.js authors · [源码](https://github.com/mrdoob/three.js) · [版本](https://www.npmjs.com/package/three/v/0.186.1)|沿用 v0 的依赖。MIT，分发库及实质部分时保留版权和许可声明。项目原有 `licenses/three.txt` 应保留，本包另附同文 `THREE-LICENSE.txt`，不带库代码。|
|验收图|E10 用上列绘制流程输出两组画面。测试展台、海面、光照为此次验证自建。中文页签使用系统安装的 [Noto Sans CJK](https://github.com/notofonts/noto-cjk)，Adobe / Google，SIL OFL 1.1。|仅交付栅格图。无字体、网页、渲染器、外部照片、纹理、其他游戏资源或执行环境随图分发。|

原件由 Library 固定版本取回，21,972,211 字节，共 1,018 个 ZIP 条目。
- Library ID 为 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`。
- 文件 ID 为 `file_00000000a7c09211ba12b1843fbc60a1`。
- SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。原件在开发前后字节数及摘要一致。CRC 检查无错误。
- 视觉参照来自原件 `su35CanopyArt.ts` 及 `models_air.ts` 的相关绘制调用。项目原有 `register.ts` 仍保管原始编号及资料来源。没有引用其外链中的工程数据。

## GitHub 优先检索

本次先用 GitHub 仓库检索，再核对可公开访问的仓库说明。目的为寻找可改作游戏外壳或普通装饰的独立美术件。检索词与返回范围如下，零命中仅限当次检索。

|检索词|结果|
|---|---|
|`ship hull low poly 3d model license:cc0-1.0`、`modular ship exterior gltf cc0`、`ship gltf model license:cc0-1.0`、`boat model glb cc0`|四条分别零命中。|
|`ship hull procedural three.js`|3 个仓库，见下方首三项。|
|`ship models 3d license:mit`|取前 8 个仓库，见下方后八项。仓库级筛选不保证资产授权。|
|`site:github.com 3d ship exterior model CC0 boat GLTF low poly ship Kenney watercraft`|人工核对 Kenney 模型镜像及引用记录。|

## 未采用的候选

以下只查说明、目录或许可线索，未提取模型或抄用实现。表中 GitHub 账号为仓库所有者，未必是模型作者。未核实许可的内容均排除，不产生再分发义务。对于显示 MIT 的仓库，若日后确有使用，需核验具体资源归属和授权，按 MIT 保留版权与许可。

|署名或仓库所有者与链接|许可核对及舍弃理由|
|---|---|
|[galbenyosef / VoxelGalleons](https://github.com/galbenyosef/VoxelGalleons)|体素帆船风格不适配，单件许可未核验。|
|[deadronos / asteroid-miner-horizons](https://github.com/deadronos/asteroid-miner-horizons) · [Vamsi-2581 / 同名项目](https://github.com/Vamsi-2581/asteroid-miner-horizons)|题材不符，单件许可未核验。|
|[omdsh-dev / dsh-genui](https://github.com/omdsh-dev/dsh-genui) · [wieslawsoltes / CadSpace](https://github.com/wieslawsoltes/CadSpace)|MIT 搜索命中，未发现适配的独立美术件和单件许可。|
|[Karthik-16-tech / NavalOps_Simulator](https://github.com/Karthik-16-tech/NavalOps_Simulator)|MIT 搜索命中。模拟项目不在纯外观取材范围，未进一步查看。|
|[IslaMurtazaev / ship3D](https://github.com/IslaMurtazaev/ship3D)|仓库标为 MIT，帆船模型不合适。|
|[manulus1 / shiptop](https://github.com/manulus1/shiptop) · [exoplanet5 / Starship-FLT16](https://github.com/exoplanet5/Starship-FLT16) · [typeWolffo / polystory](https://github.com/typeWolffo/polystory)|MIT 搜索命中，未确认可单独使用的现代船体外观。|
|[yan-sln / Nautical3DModels](https://github.com/yan-sln/Nautical3DModels)|仓库标为 MIT，船舶维修零件，与展示外壳不符。|
|Kenney · [Watercraft Kit 原站](https://kenney.nl/assets/watercraft-kit) · [shorepine 镜像](https://github.com/shorepine/kenney/blob/main/3d/watercraft/ship-cargo-c.glb) · [第三方记录](https://github.com/fastrouter/experiments-costa-vista/blob/main/ATTRIBUTION.md)|第三方列 CC0 1.0，通常无需署名。原站本次无法访问，镜像未能逐件确认。货船风格、网格和既有曲面均不匹配。|
|Kenney · [Pirate Kit 原站](https://kenney.nl/assets/pirate-kit) · [lukebrady 查看器](https://github.com/lukebrady/blackwake-pirate-ship-viewer)|查看器列资源为 CC0 1.0，通常无需署名。帆船轮廓不符，未引入。|

现有模型已具备可采样外壳、原涂装和分级绘制通道。用局部几何贴合原网格可以保留身份、比例和已有样式。检索未发现既能确认允许修改、又能在此范围内带来明显整体提升的候选，因此没有替换提议。
