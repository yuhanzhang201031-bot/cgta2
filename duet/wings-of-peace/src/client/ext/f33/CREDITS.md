# F33 · 瑶湾｜来源与许可

## 外部模型

两项均取自 [Papyszoo / CC0-Public-Domain-Models](https://github.com/Papyszoo/CC0-Public-Domain-Models/tree/77343cac874f06b73d16ad0063339df7c9ca254c/packs/kenney-city-kit-commercial)，原作者为 Kenney，原包 [City Kit (Commercial)](https://kenney.nl/assets/city-kit-commercial)。以下固定链接均指向实际下载的提交 **77343cac874f06b73d16ad0063339df7c9ca254c**。读取 GitHub 提供的独立 GLB 网格，未读取或拆包第三方游戏。

| 原件及固定链接 | 作者 / 许可 | 原件校验 | F33 中的改动与附加义务 |
| --- | --- | --- | --- |
| [building_skyscraper_c.glb](https://github.com/Papyszoo/CC0-Public-Domain-Models/blob/77343cac874f06b73d16ad0063339df7c9ca254c/packs/kenney-city-kit-commercial/models/building_skyscraper_c/building_skyscraper_c.glb) | Kenney / CC0 1.0 | 160,524 B · Git blob 5814d064a4b0aaafb7ff88513c0a600380812175 · SHA-256 bf44c4800b0a8ddf7a348e01f9b050d0cca68d57f2b5c2fefbe511e252c34bb3 | 1,704 面，书脊双卷的两个错位主楼体。调整底部比例，补曲面端部、铜色竖片与侧墙。无需强制署名或相同许可再发行。 |
| [building_skyscraper_e.glb](https://github.com/Papyszoo/CC0-Public-Domain-Models/blob/77343cac874f06b73d16ad0063339df7c9ca254c/packs/kenney-city-kit-commercial/models/building_skyscraper_e/building_skyscraper_e.glb) | Kenney / CC0 1.0 | 112,880 B · Git blob b715d25d68ace8ed17b376f16dc4dbd788bce682 · SHA-256 a54bbc8cbbaaf58cbfc4484892ee8b8fee6bc151e67318f5272a487340156580 | 1,156 面，潮门双塔两个后翼。调整基座比例、侧墙与连接，添弧角主楼身和开放式花园。无需强制署名或相同许可再发行。 |

[固定版本 pack.json](https://github.com/Papyszoo/CC0-Public-Domain-Models/blob/77343cac874f06b73d16ad0063339df7c9ca254c/packs/kenney-city-kit-commercial/pack.json) 写明原作者、官网和 CC0。[该提交 README 的 License 段](https://github.com/Papyszoo/CC0-Public-Domain-Models/blob/77343cac874f06b73d16ad0063339df7c9ca254c/README.md#license) 明确允许修改、分发与商业使用。[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) 不提供担保，不转让商标或专利权，不能暗示原作者背书。保留上述署名以便追溯。上游 store-manifest 的 pinnedSha 属于其商店清单，本包以实际取件提交和上表 blob 校验为准。

## 检索与取舍

先按 GitHub 范围检索 `city kit commercial kenney`、`site:github.com Kenney city kit commercial building skyscraper glb CC0 building-skyscraper-a`、`site:github.com CC0 skyscraper building gltf 3D model modular city buildings`。确认原包清单及摩天楼 A–E 外观后选择 C、E 的不同凹窗和框边。其他命中含链接索引、下游游戏、权利未厘清的实景办公楼或既有矩形框塔近似物，均未引入。没有从素材库找到完整匹配瑶湾的异高连体、高弧凹院、三叶并筒及鼓形菱格楼群，因此局部外壳、廊檐、街具和街区组合自行编写。

`bake.py` 仅接受上表两份 SHA-256 匹配的本地 GLB，以坐标量化、重排共顶点、按原 UV 调色带分区生成 `kenney.js`。保留原三角面，舍弃原贴图、切线、法线和元数据。运行时重算法线，使用 F33 自制窗格、粗糙度、着色和光照。预览的底模对照也采用替代色，并使用相同街台及机位。原件各使用两次，四个实例不当成四个新增模型。

## 依赖范围

[Three.js r186](https://github.com/mrdoob/three/blob/r186/LICENSE) 为 v0 项目原有外部依赖，实测 npm three 0.186.1。代码通过裸模块名导入。两个 ZIP 均不分发 Three.js 本体，宿主打包该库时应保留其 MIT 版权及许可声明。浏览器验收工具 Python、Playwright、Chromium 和 SwiftShader 未随包分发。CC0 范围限于上述模型，不为 v0 游戏或其余项目源文件另行授予许可。
