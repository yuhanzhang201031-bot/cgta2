# F20　｜　素材、许可和修改记录

2026-12-26　·　仅供本组静态外观候选核对。每项的链接均锁定到实际读取的版本。无拆包、无其他游戏可执行代码、无原版贴图和厂商标志。下列许可说明用于追踪来源，实际分发须以原文为准。

## Cessna 152 　·　 f20-c152

- GitHub 查询 `"Cessna 152" model`、`C152 FlightGear`。取自 [awall086/c152 的 Models/c152.ac](https://github.com/awall086/c152/blob/2cd4b722b11ca44652d0fbd8da3958212d792ef3/Models/c152.ac)。
- 提交 `2cd4b722b11ca44652d0fbd8da3958212d792ef3`。原始文件 SHA-256 为 `912fbf5517da07562932a4fafbac5cbce19881f79b8c4b162229a27064c84fe1`。
- [作者记录](https://github.com/awall086/c152/blob/2cd4b722b11ca44652d0fbd8da3958212d792ef3/README.md)列出 Adrián Fernández（awall086，三维与纹理）和 Gilberto Agostinho（gsagostinho，纹理及项目协作）。仅取外部网格，排除原纹理和内饰。
- [许可全文](https://github.com/awall086/c152/blob/2cd4b722b11ca44652d0fbd8da3958212d792ef3/LICENSE)为 GNU GPL v2。F20 于 2026-12-26 筛选外表、重绘朱红腰线、窗面与翼端，补外壳细节并重新计算法线和两档网格。对应源文件 `shells/c152.json.gz` 与 `build.py`，分发要求见下。

## Tecnam P2006T 　·　 f20-p2006t

- GitHub 查询 `"P2006T" model`、`P2006T`。取自 [FGMEMBERS/Tecnam-P2006T 的 Models/p2006t.ac](https://github.com/FGMEMBERS/Tecnam-P2006T/blob/6cfddb684fdb2cce6f57a01e13f58a76f9aff27d/Models/p2006t.ac)。
- 提交 `6cfddb684fdb2cce6f57a01e13f58a76f9aff27d`。原始文件 SHA-256 为 `8af40fac30e7f10bcf8f5813427b2057c16c8866d8eb9dcbe7c9385dfdf6f71a`。
- [原作说明](https://github.com/FGMEMBERS/Tecnam-P2006T/blob/6cfddb684fdb2cce6f57a01e13f58a76f9aff27d/README.txt)署名 Emmanuel Baranger（helijah）。仓库贡献者包括 iamzac。没有采用原涂装或脚本。
- [COPYING](https://github.com/FGMEMBERS/Tecnam-P2006T/blob/6cfddb684fdb2cce6f57a01e13f58a76f9aff27d/COPYING)为 GNU GPL v2。F20 于 2026-12-26 转换外壳、改绘深蓝和松石色分区、制作静态窗面、轮毂与双档几何。对应源文件 `shells/p2006t.json.gz` 与 `build.py`，分发要求见下。

## Schleicher ASK 21 　·　 f20-ask21

- GitHub 查询 `"ASK21" model`、`"ASK 21" glider 3D model gltf`。取自 [Flightradar24/fr24-3d-models 的 models/ask21.glb](https://github.com/Flightradar24/fr24-3d-models/blob/dd53267690c6a4ecbb290a3acf0284333a5d68a9/models/ask21.glb)。
- 提交 `dd53267690c6a4ecbb290a3acf0284333a5d68a9`。原始文件 SHA-256 为 `cef3b2f693f7949bcc661a54f8e143fa4595bb4926d579d71448208c18238b6e`。
- [引入作者 kalmykov](https://github.com/Flightradar24/fr24-3d-models/pull/7)。[来源清单](https://github.com/Flightradar24/fr24-3d-models/blob/dd53267690c6a4ecbb290a3acf0284333a5d68a9/README.md)指向 FlightGear / FGMEMBERS。依[上游署名记录](https://github.com/FGMEMBERS/ASK21/blob/353e7ce16b52bb7a9368b35e4293f422c6570857/AUTHORS.txt)，原作 Heiko Schulz，基于 AJ MacLeod 的早期作品，Thomas Polzer、Viktor Radnai、Benedikt Wolf、Gilberto Agostinho 更新，部分来源 Patrice Poly，另致谢 Herbert Wagner、Anders Gidenstam。该名单是来源项目记录，无从把每个顶点单独归于个人。
- 上游注明 GPL v2 或以后。采用的 [FR24 版本](https://github.com/Flightradar24/fr24-3d-models/blob/dd53267690c6a4ecbb290a3acf0284333a5d68a9/LICENSE)按其清单的 GPLv2 处理。F20 于 2026-12-26 只取旧版 glTF 的静态外表，舍弃嵌入资源，重绘珊瑚橙翼端、座舱和尾饰，重制法线与两档网格。对应源文件 `shells/ask21.json.gz` 与 `build.py`，分发要求见下。

### 三项 GPLv2 外壳的交付范围

前三项改编外壳及其生成的近远网格按 GPLv2 提供，随附 [COPYING](COPYING) 与修改日期。无担保。转发时保留原作者和许可、修改记录及免责声明，修改后的受许可作品须按相同条件提供。分发打包网格时应随附完整可编辑对应源和所需生成脚本，或按原文选择合规途径。公开并入项目之前应核对组合分发的兼容性。此处未向任何站点发布，亦未对既有项目变更许可。

可编辑输入是分件 JSON 及程序化美术源，已用 gzip 无损压缩。解开即可逐件编辑，分件按名称、顶点列表、三角索引列表排列。`build.py` 可离线重制 16 件网格，`extract.py` 是可选的溯源转换器。包内没有原游戏，也不需要下载整仓库。附带的 `COPYING` 取自第一个 GPLv2 来源。

## Ingenuity 　·　 f20-ingenuity

- GitHub 查询 `"Ingenuity" 3D model`、`nasa ingenuity helicopter GLB 3d resources`，核查 NASA 公开模型目录。取自 [NASA / NASA-3D-Resources 的 Ingenuity Mars Helicopter.glb](https://github.com/nasa/NASA-3D-Resources/blob/11ebb4ee043715aefbba6aeec8a61746fad67fa7/3D%20Models/Ingenuity%20Mars%20Helicopter/Ingenuity%20Mars%20Helicopter.glb)。
- 提交 `11ebb4ee043715aefbba6aeec8a61746fad67fa7`。原始文件 SHA-256 为 `9e5a5398ab335eae7d46335085301ce46fb7de052300b645debe8bac6d39f2b5`。
- 原始三维来源为 NASA 3D Resources。[仓库声明和贡献者](https://github.com/nasa/NASA-3D-Resources/blob/11ebb4ee043715aefbba6aeec8a61746fad67fa7/README.md)将素材标为免费且无版权限制，文件没有指明单独建模者。保留机构来源，不推定某位作者。遵守 [NASA 媒体指南](https://www.nasa.gov/nasa-brand-center/images-and-media/)，不使用 NASA 标志，不暗示官方认可，不把二次创作归为 NASA 成果，另受保护的第三方元素需另行核权。
- F20 于 2026-12-26 只提取外部网格，筛去相机组件、贴图和标志。独立绘制深色桨面、金箔装饰和蓝色分格并简化远景。可编辑输入 `shells/ingenuity.json.gz`。解码器来自 Three.js npm 0.186.1 的 glTF Draco 示例依赖，单独用于本地提取，未随包分发。

## 四款自制外观

均先在 GitHub 仓库搜索和 GitHub 站内网页索引检索。下表记录本次未选用素材的理由，搜索范围有限。四款由 F20 本次从空白几何制作，未导入第三方网格、标志、纹理或照片。作者为本次 F20 美术任务，外部模型许可、提交及再分发义务均不适用。产品名仅用于识别。右列照片仅作外观观察，未嵌入、未临摹图片像素。

| 名称 | GitHub 查询与结果 | 观察来源 |
| --- | --- | --- |
| Diamond DA20 | `"DA20" aircraft model`、`DA20 Katana`、`DA-20 Katana Eclipse exterior glb`。命中清单等非美术内容，未确认可用的同型号外壳和授权。 | [Diamond Aircraft](https://www.diamondaircraft.com/en/flight-school-solution/aircraft/da20/overview/) |
| DJI Phantom 4 | `"Phantom 4" 3D model`、`Phantom 4 drone blender`、`"DJI Phantom 4" low poly gltf obj -cad`。结果主要为测绘数据或无关的同名对象，未确认具备可修改许可的美术外壳。 | [民用产品照片](https://www.fravega.com/p/drone-dji-phantom-4-pro-v2-0-20033121/) |
| Meteodrone MM-670 | `"Meteodrone" 3D model`、`Meteodrone glb`、`MM-670 Meteodrone low-poly glTF`。未找到明确同型且可追溯授权的美术网格。 | [Meteomatics](https://www.meteomatics.com/en/technology/) |
| Helios Prototype | `"Helios" solar aircraft model`、`Helios prototype solar 3D`、`"Helios Prototype" NASA solar wing glTF`。NASA 仓库同词条对应其他天文项目，未发现适合的同型美术模型。 | [NASA 收录的外观照片](https://technology.nasa.gov/t2media/tops/img/LEW-TOPS-110/NASAimage_Helios_in_flight_1388x1050-300dpi.jpg) |

