# E14 普通车辆制作与来源清单

## 本次交付使用的内容

| 项目 | 创作者与来源 | 许可及保留事项 |
|---|---|---|
| 海港轿车主体 | 用户提供的 v0，src/client/street/harborSedan.ts 与 art.ts，原文件未署个人姓名 | 按原项目授权使用。仅依照原有局部坐标追加美术件。保留原文件及其注释，本补丁未复制原模型文件，未授予该主体新的许可 |
| 列车头车和中间车主体 | 同一份 v0，src/client/street/railArt.ts 里的 coach，原文件未署个人姓名 | 同上，保留米白、绿色和黄色线条、原车间距与既有低档。原作者身份、站外分发许可未独立核实 |
| 车身装饰及车厢装饰 | 本次 E14 原创，detail.ts | 仅新增绘制与合批逻辑。沿用原项目使用范围，未引入第三方几何、贴图、字库、声音或解包内容 |
| 邮运厢车与港区集装箱拖车 | 本次 E14 分别制作车厢、标记和外形，共享自建驾驶室，freight.ts | 本项目新作，使用虚构湾岸邮运与码头涂装，无新增第三方素材条款 |
| 滨湾公交 | 本次 E14 原创，bus.ts | 车窗、车门、目的地与顶置风扇均为几何图案，无外部素材 |
| 双钢轮压路机、仓储叉车 | 本次 E14 原创，yard.ts | 两个独立静态外观，无机件动作或运行模型 |
| 字模、车轮、镜面、材质、查看器 | 本次 E14 原创，surface.ts、trim.ts、index.ts、studio.* | 手写小型拉丁字母与数字字模用于车身。预览页中文使用设备已安装的系统字体，无字体文件随包分发 |
| Three.js 与 BufferGeometryUtils | [three.js authors](https://github.com/mrdoob/three.js/tree/r186)，项目已有依赖，隔离验证版本 0.186.1 | MIT。若转发库或实质片段需保留版权与许可声明。本包不含库，随附本机验证所用版本的 THREE-LICENSE.txt |

v0 的唯一来源为用户发送的 Wings-of-Peace-Merged-Source.zip，Library 版本 0。源标识为 libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245 和 file_00000000a7c09211ba12b1843fbc60a1。没有从工作区其他组、上游网站或 Git 仓库取另一份项目底稿。局部阅读了原街景美术入口、轮位和美术档位调用行，并参考 render/su35CanopyArt.ts 的密封带、色阶和远近档画法。未引入该文件代码。

## 检索记录

2026-12-26 UTC 先用 GitHub 仓库检索工具查询以下三组词，工具在其可见范围均返回 0 个仓库。继续用限定 github.com 的公开网页检索，再查创作者或发布页。以下均为网页级筛选，未下载、解包或复用任何候选网格。这里的许可说明仅记录页面所示信息，未审计候选包中每个文件。

- `CC0 vehicles 3d models truck car bus`
- `CC0 gltf forklift loader construction vehicles`
- `train railway vehicle 3d model CC0`
- 公开检索词包括 `site:github.com public domain CC0 glTF 3d models transit bus truck cars Quaternius`，`site:github.com 3d models low poly glTF train railway CC0 train kit Kenney`，`site:quaternius.com packs cars vehicle truck bus gltf free cars pack`，`road roller CC0 3d models construction vehicles`，`CC0 forklift 3d assets construction vehicles truck port glTF` 和 `box truck CC0 3d truck cargo terminal 3d model gltf free 3d`。

| 作者或发布方与页面 | 许可与附加义务（如使用） | 未采用原因 |
|---|---|---|
| Kenney [Car Kit](https://kenney.nl/assets/car-kit) 与 [GitHub 目录](https://github.com/TMHSDigital/Free-Game-Dev-Assets/blob/main/catalog/3d/kenney-car-kit.md) | 目录报 CC0 1.0，无强制署名。原站页面本次受 robots 限制，未独立验证 | 低多边形通用车辆，未证实可保留原轿车车壳、现有单独车轮和材质接口 |
| Kenney [Train Kit](https://kenney.nl/assets/train-kit) 与 [GitHub 目录](https://github.com/TMHSDigital/Free-Game-Dev-Assets/blob/main/catalog/3d/kenney-train-kit.md) | 目录报 CC0 1.0，无强制署名。原站同上 | 原列车已具有明确的配色、前后端和编组间距，目录不能证明替换更好 |
| Quaternius [Cars Pack](https://quaternius.com/packs/cars.html) | 页面标 CC0，无强制署名。许可允许改作 | 不替换现有车系，未证明匹配现有车轮和不带贴图的合批形式 |
| Quaternius [Public Transport Pack](https://quaternius.com/packs/publictransport.html) | 页面标 CC0，无强制署名。另参照[作者说明](https://quaternius.com/faq) | 未见与本项目列车一致的滨湾公交配色、站名和三档切换证据 |
| Squash / playedsquash [Low Poly Box Truck](https://sketchfab.com/3d-models/low-poly-box-truck-d39e9fc697044ffcb1efd447ec64acdf) | 页面许可栏为 CC Attribution，作者文字又称 CC0，存在冲突。按前者应署名、链接许可和标明改动 | 授权信息不一致，排除 |
| Mint [White Box Truck](https://mint.gg/free-3d-models/white-box-truck) 和[商用车辆目录](https://mint.gg/free-3d-commercial-vehicle-models) | 发布页标 CC0 1.0，无强制署名，单车原始作者未单独核实 | 白色厢车的材质使用多张贴图，与本组单材质顶点着色的目标不合。目录未证实港区拖车有同一套三档外观 |
| tevy [Road Roller](https://tevy.dev/models/road-roller) | 发布页标 CC0 1.0，无强制署名，未独立验证来源链 | 含可动部件和贴图，最低档约 3700 三角形。这里用闭合驾驶舱的静态设计，最远档 808 三角形 |
| tevy [Forklift](https://tevy.dev/models/forklift) | 发布页标 CC0 1.0，无强制署名，未独立验证来源链 | 页面所列最低档超过 6000 三角形且含部件层级。自建远档 508 三角形 |
| Carve [Warehouse Forklift](https://www.getcarve.app/assets/cargo-port-forklift) | 发布页标 CC0，无强制署名，未独立验证来源链 | 页面列出约 688 三角形，未证明可支持近景座舱、反光与轮毂细节 |

以上候选均非交付物。原始许可可参照 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。本清单不变更原项目权属，也不将原项目或本补丁声明为 CC0。
