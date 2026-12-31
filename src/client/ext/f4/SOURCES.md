# F4 · 素材与授权记录

## 实际采用的资产

| 资产 | 作者和来源 | 许可与附加义务 |
|---|---|---|
| 米格-29K 外壳、纹理、标志 | 本次为和平之翼 F4 原创，plates.mjs 中 mig29k，配合 index.mjs 与 finish.mjs | 无第三方模型。外部 URL、固定提交与额外署名义务均不适用。 |
| 米格-35 外壳、纹理、标志 | 本次为和平之翼 F4 原创，plates.mjs 中 mig35，配合 index.mjs 与 finish.mjs | 无第三方模型。外部 URL、固定提交与额外署名义务均不适用。 |
| 米格-31K 外壳、纹理、标志 | 本次为和平之翼 F4 原创，plates.mjs 中 mig31k，配合 index.mjs 与 finish.mjs | 无第三方模型。外部 URL、固定提交与额外署名义务均不适用。 |
| Three.js 0.186.1 | three.js authors，[源码固定提交 9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8) | 项目已有依赖，MIT。分发 Three.js 副本或实质部分时须保留版权和许可声明，全文附于 THREE-LICENSE.txt。源码和图包均不含库实现。 |

本包为项目内美术增量，不替项目另行发布开源许可。未使用外部图片、笔刷、HDR、字体文件、模型或游戏提取资源。图册由本组预览的 WebGL 帧和本机系统字体排版而成。Node.js、Playwright、Chromium 和 SwiftShader 仅用于运行与检查，未随包再分发。Three.js 基于本机已有 npm 缓存，版本和 gitHead 由 npm 元数据核对，包完整性为 `sha512-blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA==`。

## GitHub 检索与排除

本次先查重，再检索 GitHub 仓库与索引、站内网页，最后才自制。以下结果仅说明在这次公开检索中没有确认可使用、可修改且来源清楚的目标模型。未把“未命中”扩大为全网不存在。

| 机型 | GitHub 仓库检索 | 文件关键词 |
|---|---|---|
| MiG-29K | `"MiG-29K" 3d model`、`mig29k blender` | mig29k.glb、MiG-29K.glb、mig-29k.obj、MiG29K.blend、mig29k.gltf |
| MiG-35 | `"MiG-35" 3d model`、`mig35 gltf` | mig35.glb、MiG-35.glb、mig-35.obj、MiG35.blend、mig35.gltf |
| MiG-31K | `"MiG-31K" 3d model`、`mig31k blender` | mig31k.glb、MiG-31K.glb、mig-31k.obj、MiG31K.blend、mig31k.gltf |

同时用 `site:github.com "型号" 3d model gltf OR blend OR obj OR glb CC0 CC-BY` 分别查三款。六项库名查询没有符合要求的仓库。文件关键词查询只返回了若干文件名引用。仅核查候选来源及可访问的许可说明，未拉取模型、运行程序或采用任何模组。

| 候选仓库所有者与固定链接 | 许可、作者、采用决定 |
|---|---|
| [SEST-HOBBY / Seapower-mods](https://github.com/SEST-HOBBY/Seapower-mods/tree/7c4e775307bb0cabc22515780752daa55177257b) | 29K 与 35 的 obj 词命中游戏模组配置文件名。来源类型不符合约束，未采用。未确认为独立作者授权的外壳，未进一步读取配置。 |
| [naveedakhan / retel-jet](https://github.com/naveedakhan/retel-jet/tree/73f19efb4585fe7cf95456d193242b13dd4317b1) | mig35.glb 文件名引用。该提交根目录 LICENSE 和 README.md 均返回 404，未确认模型作者、改编或再分发权，未采用。 |
| [Snaffys / FlightEngine](https://github.com/Snaffys/FlightEngine/tree/f497f7e25797c4000143ed0091fdd458d7608795) | mig35.glb 文件名引用。根目录 LICENSE 返回 404，README.md 未核得该素材的明确授权或作者，未采用。 |
| [oguzyyilmaz / birlik-sahasi](https://github.com/oguzyyilmaz/birlik-sahasi/tree/cd0d101f7136f6ef839b1cb58618cc1fc40357bd) | 清单命中 mig35.glb。根目录 LICENSE 返回 404，项目说明未确认该模型独立的署名、使用与修改条件，未采用。 |

上列为排除清单。仓库所有者不能据此推定为模型作者，四者均无文件进入交付物，也未产生第三方模型的附加义务。
