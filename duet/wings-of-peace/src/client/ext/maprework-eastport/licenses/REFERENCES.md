# 南汀湾 · 街景与材质参考

## 现场照片的使用范围

先查看下面各篇的现场照片，只观察民用建筑和公共空间的比例关系。未将照片存入成品、贴图、场景底图或源码，未提取地理坐标、道路网、商标或建筑轮廓。场景名、商号、位置、标识和街道均为虚构。

| 观察项 | 公开页面 | 在本场景中的处理 |
|---|---|---|
| 商店街的店幅、交叉口和侧挑招牌 | [Japan Travel · Introducing Ota City’s Shotengai Areas](https://en.japantravel.com/tokyo/introducing-ota-city-s-shotengai-areas/41946) | 将长街面分成小铺，店牌高低错开，入口前设菜单架 |
| 小店街边与花器 | [Chloé in Japan · Shimokitazawa](https://www.chloeinjapan.com/l/shimokitazawa/) | 在立面、灯杆和行道树之间留出步行带，局部添花箱 |
| 住宅楼与裙楼 | [大公文汇 · 情牵白田邨](https://www.tkww.hk/a/202112/13/AP61b6a5aee4b07ec0fc429e6e.html) | 以连续底商、竖向带状楼面、浅色体块和彩色边框区分尺度 |
| 沿街商业层的雨棚与人行横道 | [Grassroots O2 · 元州商场街景](https://o2and00823.blogspot.com/2021/04/2021-04-29.html) | 临街退台、连续雨棚、地面层与上部住宅窗带分开 |
| 仓库出货口的地面视角 | [IIF · Shinsuna Logistics Center](https://www.iif-reit.com/english/portfolio/l-5.html) | 分跨雨棚、成组平台、檐下梁肋、卷门和停车线 |
| 港边仓库与工场进深 | [Touchi International · Real Estate Sales](https://to-chi.co.jp/en/item/realestate) | 仅参考水边厂房、仓廊与硬地前场的尺度反差，另绘岸线和码头 |

## 版本与许可

[逐件表](sources.json) 记录每件资源的完整网址、Git 提交和 blob、字节大小、SHA-256、许可和改动。均核验原件字节，旧候选未直接搬进场景。

- [Kit Cidade Low Poly](https://github.com/kayquer/kit-cidade-lowpoly/tree/7936e2e069c0dee5804eff67b023a3f982af415d) 由 Kayque Rotondo 与 Cláudia Dias Roxinol 制作，提交 7936e2e069c0dee5804eff67b023a3f982af415d。原件为 CC0 1.0。署名文件见 CITATION.cff，原许可见 LICENSE。13 件中含 7 件商业、住宅和工业建筑，4 件民用车，2 件街具。整件读取原始索引和顶点，按米制缩放、调整朝向、配色及坡面接地。部分货车额外补件。原件属低多边形，适合中远景和小构件，近观主街的层次另行建模。
- [ambientCG](https://docs.ambientcg.com/license/) 的 Lennart Demes 提供 Bricks089、Concrete034、CorrugatedSteel009、PavingStones150 四张 1K 原始颜色图。[Poly Haven](https://polyhaven.com/license) 的 Asphalt 02 由 Rob Tuytel 制作，Concrete Floor Worn 001 由 Dimitrios Savva 摄影、Rico Cilliers 处理。材质原件均为 CC0 1.0，取自 [GitHub 镜像](https://github.com/OmniTender-Systems/game-visual-assets/blob/8d5e1881b519d2f1f7573cebf9a86798067d149a/ATTRIBUTION.md) 固定提交 8d5e1881b519d2f1f7573cebf9a86798067d149a。CC0 许可允许复制、修改、商用及再分发。上游许可仅覆盖相应素材。
- [Three.js r170](https://github.com/mrdoob/three.js/tree/beab9e845f9e5ae11d648f55b24a0e910b56a85a) 由 Three.js Authors 维护，MIT 许可。保留版权和许可全文，随查看器一并分发。浏览器以本机中文字库绘制招牌，未分发字体文件。不同平台字形可能变化。
- 重做包没有引入 GPL 模型或 GPL 代码。合并源码里的 GPL、署名及相同方式共享等第三方材料未移植。本次没有处理原项目整体再分发授权。将来若分发 GPL 覆盖的改编作品，须按具体版本保留许可和版权、标记修改、提供对应完整源码并遵循同许可等适用义务。本次 CC0 和 MIT 条目不为原项目其他内容提供授权。
- 合并版 v0 的 5 个视觉参考文件哈希见 sources.json 中 baseline。只读观察大地图基础立面的物理重复尺度、开窗比例、屋脊取向与色调，另查既有街面几何表达。用本分区全新地块、相机、光照及公用地面生成同场基准示意，避免运行混合项目。没有复原原版实际场景或其全部细节。
