# C1　喷火 Mk Ia 与 Bf 109 E-4 座舱内饰

两款独立的静态美术候选。喷火采用弧形窗、灰绿内衬、红棕座桶和黄铜滚边，Bf 109 使用折面窗、蓝灰色内衬、深色软垫和分层表座。按历史风格处理窗形、色彩和材质。仪表排列、数字、刻度、指针方向均为虚构，和真实仪表无对应关系。表盘无单位，无数据输入、操纵系统或动画。无屏幕。

## 交付模型

| 机型 | 文件 | 三角面 | 字节 |
|---|---|---:|---:|
| 喷火 | models/spitfire-C1.glb | 27,751 | 1,849,568 |
| 喷火 | models/spitfire-C1-low.glb | 2,817 | 283,244 |
| Bf 109 | models/bf109-C1.glb | 22,096 | 1,534,252 |
| Bf 109 | models/bf109-C1-low.glb | 2,178 | 251,216 |

均为 glTF 2.0 二进制，米制，机头 −Z，上 +Y，左 −X，沿用原机 GLB 的机身原点。窗材质 Pane 采用透明混合，纹理均为内嵌 PNG。两档保留相同节点名。Eye 为空节点，Needle_01 至 Needle_08 的局部原点在各自表心。Frames、Windows、Deck、Interior_Shell、Bucket、Webbing、Panel、Dials 分件。远景省去部分包边、扣件与细部纹理。

## 版本与复核

工作底稿为 Wings-of-Peace-V175M9-Source.zip 的独立完整副本，108671457 字节。3-最新源码 顶层未见 Part1of4 至 Part4of4。原件与副本 SHA-256 均为 178fcd8c33a564d9b519d297cb6fe484096da92c4fa15e1d33198c890cd1f6b1，压缩包 CRC 检查通过。

art/interiors.py 生成两款内饰及内嵌贴图。复现环境为 Python 3.13.9、NumPy 2.3.5、Pillow 12.0.0。若要重建，请在本包的副本中运行 python -B art/interiors.py，输出到该副本的 models 目录。python -B art/validate.py 可只读检查 GLB 结构、顶点与索引、有无退化三角面、贴图、节点和两档大小。art/checks.json 记录本次检查与四个文件的 SHA-256。该脚本为专项检查，未使用 Khronos 全套验证器。

## 参考与许可

- 已在 GitHub 做 22 组仓库关键词检索，查看 6 个候选仓库的分支及历史提交摘要，详见 art/github.json。
- 采用 Kenton Wang（Kenton-GMI）独立展示库 [Muster](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4) 的部分纯美术造型。MIT 许可允许商用和修改，保留 [许可证](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/LICENSE) 原文于 licenses/Muster-MIT.txt。对照 54898ef5fd2df34d0a0649dbd800cb5413ddef4b 和 7d2fa86ebc3b999eaf085831cdcd5dccefea63d4，以下两文件内容一致。
- [喷火 IXc](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/uk/spitfire-ix/cockpit.ts) 取 halfArch 的弧窗曲线和座桶、织带造型。[Bf 109 G-6](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/germany/bf-109-g6/cockpit.ts) 取 hoodPts 的分段窗形、座桶和织带构图。上游机型与游戏目标型别不同，重新按 V175M9 原机轮廓制作两套框架，并原创内衬、软垫、虚构表盘、贴图和两档模型。未取用原项目的操纵或瞄准部件，未使用其他游戏资源或 GPL 素材。
- 喷火座椅及色彩参考 [座椅照片](https://uk.pinterest.com/pin/the-seat-in-the-spitfire-was-made-of-the-early-composite-material-called-srbp-or-synthetic-resinbonded-paper-henc--353814114472415356/) 和 [Mk I 内衬照片](https://www.pinterest.com/pin/736057132833415399/)。Bf 109 参考 [E 型修复机照片](https://silodrome.com/messerschmitt-bf-109-for-sale/) 及 [E-4 历史照片](https://aircrewremembrancesociety.co.uk/Luftwaffe-Losses-ARS.co.uk/styled-17/styled-528/index.html)。照片仅作颜色、材质和可视窗参考，未打包或投影为贴图。
- 表内数字使用 Pillow 12.0.0 默认字体 [Aileron Regular](https://dotcolon.net/fonts/aileron/)（dotcolon，No Rights Reserved）栅格化。没有分发字体文件。渲染使用项目内 Three.js r170，随附 licenses/Three-MIT.txt。

## 实渲与限制

外观对照使用 V175M9 的 src/client/ext/ww2air/models/spitfire.glb、bf109.glb。原机玻璃和框架在同一个 Airframe 网格中，原玻璃材质不透明，座舱下还有连续蒙皮。直接叠放会遮住候选。因此只在外观对照右图的渲染内存中隐藏旧舱盖、旧框与局部蒙皮，保留原件的前后蒙皮并隐藏候选 Deck。剖口附近仍可见部分蒙皮与边框衔接。独立内饰图可看清候选自身。相机、剖视范围及渲染方式见对照图包说明。

仅核验本地独立静态渲染和以上结构项目。未接入游戏，未测试游戏内镜头切换、全角度遮挡和穿插、移动端、实际显卡或帧率。保留原机，不交整机、菜单、展示页或接入补丁。

