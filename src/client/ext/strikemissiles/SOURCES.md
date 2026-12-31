# 和平之翼 A6 · 来源与许可记录

## 交付物的作者与许可

| 对象 | 作者或来源 | 许可与使用情况 |
| --- | --- | --- |
| [20 个模型](models/)、内嵌贴图、涂装、模块和图册界面 | OpenAI Codex 为本次和平之翼 A6 任务生成 | 全部为本地自建作品，可在本项目内使用和修改。没有引入第三方模型、纹理或其他游戏的拆包内容。未替项目方设置对外开源许可证。 |
| [three.js r180](https://github.com/mrdoob/three.js/tree/r180) | three.js authors | [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE)。预览页内嵌打包后的库与许可全文，另附 ZIP 根目录 `THREE-LICENSE.txt`。游戏模块使用宿主提供的 three.js。 |
| [GLTFLoader](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/loaders/GLTFLoader.js)、[OrbitControls](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/controls/OrbitControls.js)、[RoomEnvironment](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/environments/RoomEnvironment.js) | three.js authors | 同一 three.js 仓库的 MIT 附加组件。后两项仅用于本地预览。 |
| [glTF Validator](https://github.com/KhronosGroup/glTF-Validator) | Khronos Group | [Apache-2.0](https://github.com/KhronosGroup/glTF-Validator/blob/main/LICENSE)。仅本地校验，未随包分发程序。 |

游戏显示用途限定在外观。色带、标识、接缝、颜色和局部构形是美术设计，截图来自包内 GLB 的实际 three.js 渲染。字体文件没有随包分发。

## GitHub 素材排查

建模前通过 GitHub 公开仓库搜索、仓库页面和文件树排查素材。组合查询包含 [missile 3d model](https://github.com/search?q=missile+3d+model&type=repositories)、[YJ-83](https://github.com/search?q=YJ-83+missile&type=repositories)、[YJ-12](https://github.com/search?q=YJ-12+missile&type=repositories)、[鹰击 导弹](https://github.com/search?q=鹰击+导弹&type=repositories)、[Harpoon](https://github.com/search?q=AGM-84+harpoon&type=repositories)、[AGM-65](https://github.com/search?q=AGM-65+Maverick+3d+model&type=repositories)、[Tomahawk](https://github.com/search?q=tomahawk+missile+model&type=repositories) 和 [AGM-158](https://github.com/search?q=AGM-158+3D+model&type=repositories)。补查了 YJ-8、YJ-18、YJ-62、C-802、RGM-109 和 Storm Shadow 等名称。

下表的作者列为仓库账号或项目名。许可只描述查阅到的仓库标注，不能据此推断仓库所引用的第三方模型也受同一许可覆盖。所有候选的几何、图片、纹理与实现均未进入交付物。

| 仓库 | 作者或账号 | 仓库许可 | 未采用的原因 |
| --- | --- | --- | --- |
| [missile](https://github.com/chengdaqi/missile) | chengdaqi | 未见明确许可证 | 页面只列 README，未找到模型文件。 |
| [brahmos](https://github.com/sastejugaad/brahmos) | sastejugaad | 未见明确许可证 | 有 STL 目录，未核实可修改并再分发的授权。 |
| [C-802-Missile-Mach-Speed](https://github.com/ahmedsheraz1/C-802-Missile-Mach-Speed) | ahmedsheraz1 | [BSD-3-Clause](https://github.com/ahmedsheraz1/C-802-Missile-Mach-Speed/blob/main/LICENSE) | 根目录是脚本与说明，没有对应美术网格。 |
| [Apogee](https://github.com/iddictive/Apogee) | iddictive | [Apache-2.0](https://github.com/iddictive/Apogee/blob/main/LICENSE) | 公开示例为其他型号的程序化外形，未找到本批型号可独立复用的美术文件。 |
| [agm158-jassm-dive](https://github.com/NachinBombin/agm158-jassm-dive) | NachinBombin | 未见明确许可证 | 游戏模组，引用游戏内容，排除。 |
| [salvoconquest](https://github.com/fletchjobrien/salvoconquest) | fletchjobrien | 未见明确许可证 | 游戏说明提及鹰击型号，未核实有独立模型使用许可。 |
| [deep-strike](https://github.com/glucero0/deep-strike) | glucero0 | [MIT](https://github.com/glucero0/deep-strike/blob/main/LICENSE) | 说明列出相关型号。未核实有来源清晰的独立素材，不从游戏实现中拆取。 |
| [3d-plane](https://github.com/sinataghva/3d-plane) | sinataghva | [MIT](https://github.com/sinataghva/3d-plane/blob/main/LICENSE) | 游戏说明提及 AGM-65，未从游戏取用模型。 |
| [tatertotsflightsim](https://github.com/JaredTate/tatertotsflightsim) | JaredTate | [MIT](https://github.com/JaredTate/tatertotsflightsim/blob/main/LICENSE) | 游戏工程，未能确认独立外形资产的来源链，排除。 |
| [A-10](https://github.com/FGMEMBERS/A-10/tree/89a5e6f5f23dcc68d35b030b946d8406cb412dc3/Models/Stores) | FGMEMBERS | [仓库 COPYING](https://github.com/FGMEMBERS/A-10/blob/89a5e6f5f23dcc68d35b030b946d8406cb412dc3/COPYING) | 检查文件树未见对应的 AGM-65 独立模型。 |

以上为本次检索范围内的结论。部分 GitHub 请求曾受限流和超时影响，改用仓库主页交叉核查。未把无许可证的公开文件视为可自由使用的素材。

## 公开外形尺寸

单位为米。横截面默认填直径，扁平体使用宽 × 高。横线表示缺少本次可可靠采用的同版本数据。长度用于场景标尺，其他数字为公开外形参照，不代表建模测绘精度。数据只摘取公开数字，未复制相关页面的插图、照片、表格或原文段落。

| 型号 | 长 | 主体横截面 | 翼展 | 来源及取舍 |
| --- | ---: | ---: | ---: | --- |
| YJ-83 | 6.38 | 0.36 | 1.22 | [英文维基百科贡献者](https://en.wikipedia.org/wiki/YJ-83)的整组数字。[中文条目](https://zh.wikipedia.org/wiki/鹰击83反舰导弹)另列 6.86，差别未有充分资料消解。 |
| YJ-12 | 约 7 | — | — | [中文维基百科贡献者](https://zh.wikipedia.org/wiki/鹰击12反舰导弹)列早期型号，[法文条目](https://fr.wikipedia.org/wiki/YJ-12)亦给约长。直径被标为推测，未列作确值。 |
| YJ-62 | 6.1 | 0.54 | 2.9 | [IS Missilery.info](https://en.missilery.info/missile/c-602)列无助推段尺寸。[英文条目](https://en.wikipedia.org/wiki/YJ-62)直径与其引用页不一致，取引用页数字。 |
| YJ-18 | 约 8.2 | — | — | [英文维基百科贡献者](https://en.wikipedia.org/wiki/YJ-18)的含后段长度，与[中文条目](https://zh.wikipedia.org/wiki/鹰击18反舰导弹)所列范围相容。 |
| YJ-8 | 5.814 | 0.36 | 1.22 | [中文维基百科贡献者](https://zh.wikipedia.org/wiki/鹰击8反舰导弹)。[英文条目](https://en.wikipedia.org/wiki/YJ-8)长度取两位小数。 |
| AGM-84D | 3.85 | 0.343 | 0.914 | [Andreas Parsch · Harpoon](https://www.designation-systems.net/dusrm/m-84.html)，空射型一列。 |
| AGM-65 | 2.49 | 0.305 | 0.719 | [Andreas Parsch · Maverick](https://www.designation-systems.net/dusrm/m-65.html)，共用的外形数据。 |
| RGM-109C | 5.56 | 0.531 | 2.62 | [Andreas Parsch · Tomahawk](https://www.designation-systems.net/dusrm/m-109.html)，RGM/UGM-109C/E 表，无助推段。 |
| AGM-158A | 4.29 | 0.55 × 0.45 | 2.4 | [Andreas Parsch · JASSM](https://www.designation-systems.net/dusrm/m-158.html)的 A 型长度和翼展，宽高参考[英文维基百科贡献者](https://en.wikipedia.org/wiki/AGM-158_JASSM)。 |
| Storm Shadow | 5.10 | 0.63 × 0.48 | 3.0 | 长度来自 [MBDA](https://www.mbda-systems.com/products/deep-strike/storm-shadow-scalp/)，宽高和翼展参考[英文维基百科贡献者](https://en.wikipedia.org/wiki/Storm_Shadow)。 |

维基百科文字按各页面标注的 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 等条款提供。其余参考页保留各自的版权与站点条款。本包没有采用这些站点的美术资源，也不使用这些页面的许可给新制模型定许可。
