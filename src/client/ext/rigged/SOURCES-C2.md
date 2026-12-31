# C2 美术来源和授权

## 实际使用的内容

- P-51D 座椅底盆、侧边和肩带比例改自 Kenton Wang 的 Muster 项目。MIT 允许商用、修改和再分发，保留版权及许可全文于 Muster-MIT.txt。使用 [座椅美术片段](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/usa/p51d/cockpit.ts#L283-L301) 中的造型关系，转为独立 Python 几何，重做坐垫、边线、内衬、纹理、扣件和配色。仓库 [Kenton-GMI/muster-ww2](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4)，main，提交 7d2fa86ebc3b999eaf085831cdcd5dccefea63d4。[MIT 原文](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/LICENSE)。
- 本次还查了 [旧提交 54898ef](https://github.com/Kenton-GMI/muster-ww2/commit/54898ef5fd2df34d0a0649dbd800cb5413ddef4b) 的相同路径和许可，座舱文件与本次选用提交一致。该仓库的 a6m 文件检索只返回路线图。
- 两款窗框轮廓和视点配合《和平之翼》V175M9 的游戏外观资产。对应原机由项目 A8 制作，来自 src/client/ext/pacificair/models 下的 p51d.glb、a6m5.glb。原机元数据注明上游为 Kenton Wang 的 Muster，MIT，详见上条。仅观察原机几何并作对照，未把整机网格或图集打入 C2。A6M5 的座椅、内衬以及两款虚构表盘、刻字和材质纹理均由本次生成。
- 渲染工具使用 Three.js Authors 的 [Three.js r170](https://github.com/mrdoob/three.js/tree/r170)，MIT，保留 THREE-LICENSE.txt。主模块取自同版项目 maprework-eastport/vendor，配套 GLTFLoader 与 BufferGeometryUtils 取自 Three.js r170。工具只用于本机离线渲染，交付包不含浏览器、工具库或展示页。

## 外观照片参考

只参考舱框、色调和材质质感，照片未用作贴图，仪表组合为自拟。

- United States Army Air Forces，[North American P-51D Mustang cockpit](https://commons.wikimedia.org/wiki/File:North_American_P-51D_Mustang_cockpit.jpg)，黑白照片。
- Max Smith，[A6M5 Zero Model 52 cockpit](https://commons.wikimedia.org/wiki/File:A6M5_Zero_Model_52_cockpit.jpg)，鹿屋博物馆，2007 年 6 月。

## 检索与排除

GitHub 仓库关键词和命中仓库详见 search.json。共 24 组，前 20 组按仓库搜索，后 4 组带 README 和许可证条件，后者每组最多留前 8 个返回。命中不代表具备合格的独立座舱。另按文件和提交检索 cockpit、a6m。已查下列仓库的可见分支及历史，未找到符合本任务范围、可单独取用的零战座舱美术，因此原创。

- [Zaretto/p51d](https://github.com/Zaretto/p51d/tree/bf94556c1be8941e21e6828b980737bb143efd5e)，Hal Van Engel，master，[COPYING](https://github.com/Zaretto/p51d/blob/bf94556c1be8941e21e6828b980737bb143efd5e/COPYING) 载有 GPL v2。核对 [旧提交 26336b1](https://github.com/Zaretto/p51d/commit/26336b1e7fdc9400e2d8148d32bd4e4184df8cb9)。属于整套模拟项目，范围不合，未采用。
- [John-Bray/ZERO_CSL8](https://github.com/John-Bray/ZERO_CSL8/tree/0fb3ae0f94a4b81d44d53b3debe46342fe921ee3)，John Bray，master，[署名](https://github.com/John-Bray/ZERO_CSL8/blob/0fb3ae0f94a4b81d44d53b3debe46342fe921ee3/credits.txt) 提及 Syd Adams、Tat Nishioka 的 A6M2，仓库 [LICENSE](https://github.com/John-Bray/ZERO_CSL8/blob/0fb3ae0f94a4b81d44d53b3debe46342fe921ee3/LICENSE) 为 GPL v3。核对 [初始提交 f1189fb](https://github.com/John-Bray/ZERO_CSL8/commit/f1189fbbcab6bbebbea54ff9cca42bc610deef5e) 和后续文件清单。机型和用途不合，未采用。
- [dasokkk/A6M5](https://github.com/dasokkk/A6M5/tree/82dc90dbfd8104f8f323d902b8fc0284d9ba4ebb)，Kerem Daşmaz，main，MIT。同名的非美术软件，未采用。

本包没有 GPL 内容，也没有从其他游戏拆取资源。
