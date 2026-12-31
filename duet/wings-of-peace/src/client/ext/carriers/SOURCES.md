# 和平之翼 A4 · 素材来源与授权记录

## 实际使用的模型

| 文件 | 原作者与取得位置 | 许可与处理 |
| --- | --- | --- |
| [models/fujian.glb](models/fujian.glb) | 和平之翼 A4 本次原创，建模与甲板绘制见包内 `authoring/ships.mjs`、`deck.mjs` | 项目自制，无第三方模型许可 |
| [models/shandong.glb](models/shandong.glb) | 和平之翼 A4 本次原创，同上，独立舷侧轮廓和滑跃曲线 | 项目自制，无第三方模型许可 |
| [models/ford.glb](models/ford.glb) | 和平之翼 A4 本次原创，同上，独立甲板布局和舰岛配置 | 项目自制，无第三方模型许可 |
| [models/z20.glb](models/z20.glb) | 和平之翼 A4 本次原创，见包内 `authoring/z20.mjs` | 项目自制，无第三方模型许可 |
| [models/mh60r.glb](models/mh60r.glb) | [mgg8](https://sketchfab.com/mgg8) · [Sikorsky MH-60R Seahawk — 166563](https://sketchfab.com/3d-models/bc3016ba639043b7b354544625c94348) · [Aviation Gazetteer 机型页](https://airmuseums.co.uk/hangar/sikorsky-mh-60r-seahawk) · [原始 GLB](https://airmuseums.co.uk/models/aircraft/sikorsky-mh-60r-seahawk.glb) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，[作者发布元数据](https://api.sketchfab.com/v3/models/bc3016ba639043b7b354544625c94348)，本包提供改造版 |
| [models/ka27.glb](models/ka27.glb) | [mgg8](https://sketchfab.com/mgg8) · [Kamov Ka-27](https://sketchfab.com/3d-models/0ffe5e991aca48efacb178e39e495eb7) · [Aviation Gazetteer 机型页](https://airmuseums.co.uk/hangar/kamov-ka-27) · [原始 GLB](https://airmuseums.co.uk/models/aircraft/kamov-ka-27.glb) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，[作者发布元数据](https://api.sketchfab.com/v3/models/0ffe5e991aca48efacb178e39e495eb7)，本包提供改造版 |

四个自制模型及新增代码由 Codex 在本次委托中制作，供本项目使用和修改。未为这些新增部分指定对外开源许可。表中的 CC0 仅对应 mgg8 的两件原作。涂装、标识和型号名称不表示相关机构认可或参与。六款均未使用从游戏中拆出的模型、贴图或音频。

### 取材证据与修改

mgg8 在两件作品的发布记录中说明模型用 Blender 制作、有 AI 辅助，并指向各自的 Aviation Gazetteer 页面。两件原始 GLB 均由该站公开下载链接取得。许可来自作者发布记录，机型、涂装及原始三角面数与记录一致。包内 `licenses/source-records.json` 保留许可字段、时间、来源 URL 和原始 SHA-256。支持 CC0 的项目可保留简短致谢 “Aircraft models adapted from mgg8 / Aviation Gazetteer, CC0 1.0”。

- MH-60R 从 227,806 减至 77,396 三角面，约减少 66%。拆分主桨、斜置尾桨和桨毂，调整旋翼高度和舱窗，移除右侧部分外挂并补充起落架支撑。
- 卡-27 从 116,609 减至 40,233 三角面，约减少 65%。按连通网格提取两层三叶旋翼和连接件，拉开下桨与机身间距，调整舱门、舷窗和进气口，移除尾梁下的外挂。下载网格已经展开桨叶。
- 两机烘入原坐标变换，统一朝向，合并材质批次，生成切线，把原来依赖 Meshopt、量化与 WebP 扩展的文件转成标准 GLB。纹理转为内嵌 JPEG 或 PNG，部分纹理缩小。重点减少渲染面数和运行时依赖，未压缩的几何数据会增大单个 GLB 的字节数。

## 查找过但未采用的候选

先查 GitHub 公开仓库搜索、项目首页、README 和许可信息，再查独立作者公开发布页。以下是本次可查范围内的代表性记录，未对 GitHub 全站代码或所有历史版本做穷举。搜索结果会变化。

| 检索方向 | 项目或作者 | 排除原因 |
| --- | --- | --- |
| [福建舰](https://github.com/search?q=%E7%A6%8F%E5%BB%BA%E8%88%B0&type=repositories)、[山东舰](https://github.com/search?q=%E5%B1%B1%E4%B8%9C%E8%88%B0+%E8%88%AA%E6%AF%8D+in%3Areadme&type=repositories) | [gaoersheng8-web / deep-blue-carrier](https://github.com/gaoersheng8-web/deep-blue-carrier)、[Wangyixuan0 / aircraft-carrier](https://github.com/Wangyixuan0/aircraft-carrier) | 前者标明了部分照片及环境素材的许可，未找到允许改用其舰体代码的明确许可。后者是介绍网站，未核实可用的同型 3D 资产。 |
| [CVN-78](https://github.com/search?q=CVN-78&type=repositories)、[MH-60R](https://github.com/search?q=MH-60R&type=repositories) | [Liyucheng1997 / 211_lab-aircraft-carrier](https://github.com/Liyucheng1997/211_lab-aircraft-carrier) | README 描述了福特号和 MH-60R，仓库许可接口返回 404，未发现明确的修改及再分发授权。未复制其代码或资产。 |
| [MH-60R helicopter](https://github.com/search?q=MH-60R+helicopter&type=repositories) | [mulebennett5-source / ISAR_Processor](https://github.com/mulebennett5-source/ISAR_Processor) | GPL-3.0，雷达处理软件，未提供所需直升机模型。 |
| [Z-20 helicopter](https://github.com/search?q=Z-20+helicopter&type=repositories)、[Ka-27 helicopter](https://github.com/search?q=Ka-27+helicopter&type=repositories)、[Ka27](https://github.com/search?q=Ka27&type=repositories) | GitHub 机型与英文别名查询 | 已返回的仓库结果中未核实可改用的对应模型。 |
| 航母补查 | [businessyuen · Chinese Aircraft Carrier](https://sketchfab.com/3d-models/f9ddadfc6988414fa15da2cb1b1de545)、[lucasl1021 · aircraft carrier](https://sketchfab.com/3d-models/863ce6e15d924faeba20aa6b8ec58010)、Void 的 [CVN-78](https://sketchfab.com/3d-models/faad445ded2d46cfb28d98cba80f6f1e) 和 [US CVN 78](https://sketchfab.com/3d-models/7c70d7f4fbda419ba0c2e59842f3b241) | 页面标注 CC Attribution。公开下载接口均返回 HTTP 401，当前未取得可核实的源文件。中国航母候选也未明确具体舰型。 |
| 直-20 补查 | [EXcalibur117 · Z-20A](https://sketchfab.com/3d-models/0e20ef4f6ffa4d62bb9710fc4646774a) | [Free Standard](https://sketchfab.com/licenses)，为通用型，未核实允许作为独立可编辑资产打包交付。 |

## 软件

- 离线预览中嵌入 [three.js r180](https://github.com/mrdoob/three.js/tree/r180) 及同版本 GLTFLoader、OrbitControls、RoomEnvironment。作者为 three.js authors，采用 [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE)，许可全文在 [licenses/three-MIT.txt](licenses/three-MIT.txt)。
- 建模、打包与测试采用 [glTF Transform](https://github.com/donmccurdy/glTF-Transform)（Don McCurdy 与贡献者，MIT）、[meshoptimizer](https://github.com/zeux/meshoptimizer)（Arseny Kapoulkine，MIT）、[@napi-rs/canvas](https://github.com/Brooooooklyn/canvas)（项目贡献者，MIT）、[esbuild](https://github.com/evanw/esbuild)（Evan Wallace，MIT）、[glTF Validator](https://github.com/KhronosGroup/glTF-Validator)（Khronos Group，Apache-2.0）及 [Playwright](https://github.com/microsoft/playwright)（Microsoft，Apache-2.0）。这些工具无需随游戏安装。截图来自本包的 three.js 渲染，天空、海面、尾流与自制涂装均由程序生成。

