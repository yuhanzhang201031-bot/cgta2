# N6 · 四款双尾装饰外壳

《和平之翼》V175M9 机体美术配件。每个 GLB 都含左右一对。两组外观按任务单的风格要求进行美术分配，具体批次没有考证。外壁、折边、色差与磨损均为原创。中心贯通，深色来自折边和渐暗的背面材质。GLB 内无发光面、内部总成、机身或动作控制。

|机型 ID|外观选择|近景三角面|远景三角面|近景字节|远景字节|
|---|---|---:|---:|---:|---:|
|j16|太行风格，偏冷的宽银灰片|29,412|4,608|2,015,816|200,328|
|j11b|太行风格，偏暖的宽片，短套环|29,412|4,608|2,015,080|200,360|
|j15|AL-31 风格，深灰蓝叠片，较长套环|26,400|4,096|1,873,332|178,240|
|su34|AL-31 风格，暖灰叠片，较宽尾缘|26,400|4,096|1,874,036|178,692|

## 文件与坐标

- art/{id}-nozzles-near.glb 和 art/{id}-nozzles-far.glb 使用普通 glTF 2.0 二进制格式。近景含内嵌的程序化底色与金属度、粗糙度贴图。远景使用顶点颜色简化表面，每个装饰片保留独立原点。两档均无外链、Draco 和动画。
- build.py 是可编辑美术源文件。测试环境为 Python 3.13.9、NumPy 2.3.5、Pillow 12.0.0。解压到独立可写目录后运行 python build.py 会重建同目录 art 内的八件模型。checks.json 保存最终文件的 SHA-256、按节点实例累计的面数、开口和格式检查。
- 游戏美术单位为米，文件总原点位于机体中心。机头 −Z，上 +Y，左 −X。Nozzle_1 对应左件，Nozzle_2 对应右件。Band_1、Band_2 为固定套环。Petal_1_01 等节点的原点位于片根，用于美术编辑。片数和表面分段按画面效果选取。
- 挂点读取自 V175M9 美术模型。清单给出末端，节点位于根部。以下仅为游戏文件坐标。

|ID|两根节点 X|Y|根部 Z|尾缘 Z|游戏基准半径|
|---|---|---:|---:|---:|---:|
|j16|−1.40 / +1.40|−0.50|9.650|10.456|0.560|
|j11b、j15|−1.40 / +1.40|−0.50|9.650|10.456|0.544|
|su34|−1.45 / +1.45|−0.52|9.930|10.736|0.580|

清单的 10.46、10.74 和 0.54 为显示精度下的取整值。预览时将文件整体绕 Y 转 180°，与游戏场景的 +Z 机头方向对齐。按文件整体摆放时，左右挂点偏差均小于 0.000001 个游戏单位。

## 验证及范围

本次使用 3-最新源码/Wings-of-Peace-V175M9-Source.zip 完整同版本源码包。开工时目录内未见四分卷。独立副本和原包的 SHA-256 相同，为 178FCD8C33A564D9B519D297CB6FE484096DA92C4FA15E1D33198C890CD1F6B1。参照 4-任务/机型清单.md、src/client/render/models_air.ts 和 nozzleShell.ts 中的美术空间及命名。

- 全部八件以 glTF Validator 2.0.0-dev.3.10 校验，错误、警告、信息和提示均为零。检查了三角形退化、独立节点、占用字节、双侧面数和开口。对每个三角形检验其三个顶点向同一径向单位向量的投影，确认整个三角形都在中心留空区之外。
- 在独立的无界面 Chrome 中，以 ANGLE SwiftShader 软件渲染。用 V175M9 的 createModel 实例化原机，用 glbJets.loadGlb 读取零件，隐藏原外壳网格后将 N6 GLB 直接挂到同一场景。原机的既有中心图案在新旧两侧均可见，独立零件图展示实际空腔。未修改公共源码。
- 每架五张并排 PNG。rear、angle、close 分别为正后方、斜后方、左侧局部的原版和新版同机位比较。lod 固定机体，仅切换零件近远档。solo 单独展示两档开口。每对画面使用同一相机、光照、曝光、背景和机体状态。render.json 记录视角、驱动、模型哈希和图像哈希。
- V175M9 中这四个型号未在 nozzleShell.ts 的静态映射中注册。本次对照显示 GLB 自身的 PBR 材质。现有合批函数读取材质基础色，接入后贴图细节和光泽可能有所不同。正式合批、游戏自动 LOD 切换、真机显卡性能与实飞状态没试过。交付范围为静态美术零件。

## 来源及许可

N6 的形状、程序化纹理和生成脚本均由 Codex 为本项目原创。没有引入第三方模型、贴图、游戏拆件或 GPL 文件，因而没有第三方资产授权条款需要随件转交。项目素材的许可由项目方决定。依赖库、原机源码和整机资源没有打进模型包。下列仓库和图片仅作检索、授权排查与外观观察。

### GitHub 检索记录

优先检索独立、可修改和可商用的美术件。下表为各次返回并查看的条目数，受到每次结果上限约束，不能解释为 GitHub 全站总数。

|入口|关键词|返回数|
|---|---|---:|
|仓库|["J-16" Shenyang 3D](https://github.com/search?q=%22J-16%22%20Shenyang%203D&type=repositories)|0|
|仓库|["J-11B" model](https://github.com/search?q=%22J-11B%22%20model&type=repositories)|0|
|仓库|["J-15" Shenyang blender](https://github.com/search?q=%22J-15%22%20Shenyang%20blender&type=repositories)|0|
|仓库|["Su-34" 3D model](https://github.com/search?q=%22Su-34%22%203D%20model&type=repositories)|0|
|仓库|["WS-10" nozzle 3d](https://github.com/search?q=%22WS-10%22%20nozzle%203d&type=repositories)|0|
|仓库|["AL-31" nozzle model](https://github.com/search?q=%22AL-31%22%20nozzle%20model&type=repositories)|0|
|仓库|[Flanker glTF aircraft](https://github.com/search?q=Flanker%20glTF%20aircraft&type=repositories)|0|
|仓库|["Su-27" blender](https://github.com/search?q=%22Su-27%22%20blender&type=repositories)|0|
|仓库|["Su-33" 3d model](https://github.com/search?q=%22Su-33%22%203d%20model&type=repositories)|0|
|仓库|[jet exhaust nozzle blender](https://github.com/search?q=jet%20exhaust%20nozzle%20blender&type=repositories)|0|
|仓库|[歼16 三维 模型](https://github.com/search?q=%E6%AD%BC16%20%E4%B8%89%E7%BB%B4%20%E6%A8%A1%E5%9E%8B&type=repositories)|0|
|仓库|[太行 喷口 模型](https://github.com/search?q=%E5%A4%AA%E8%A1%8C%20%E5%96%B7%E5%8F%A3%20%E6%A8%A1%E5%9E%8B&type=repositories)|0|
|仓库|["Su-27"](https://github.com/search?q=%22Su-27%22&type=repositories)|10|
|仓库|["Su-34"](https://github.com/search?q=%22Su-34%22&type=repositories)|10|
|仓库|["J-11B"](https://github.com/search?q=%22J-11B%22&type=repositories)|10|
|仓库|["Shenyang J-15"](https://github.com/search?q=%22Shenyang%20J-15%22&type=repositories)|0|
|仓库|["Shenyang J-16"](https://github.com/search?q=%22Shenyang%20J-16%22&type=repositories)|0|
|仓库|["Flanker" aircraft](https://github.com/search?q=%22Flanker%22%20aircraft&type=repositories)|2|
|仓库|[GLTF airplanes](https://github.com/search?q=GLTF%20airplanes&type=repositories)|1|
|仓库|[jet nozzle 3D](https://github.com/search?q=jet%20nozzle%203D&type=repositories)|4|
|文件引用|["j16.glb"](https://github.com/search?q=%22j16.glb%22&type=code)|4|
|文件引用|["j11b.glb"](https://github.com/search?q=%22j11b.glb%22&type=code)|2|
|文件引用|["j15.glb"](https://github.com/search?q=%22j15.glb%22&type=code)|4|
|文件引用|["su34.glb"](https://github.com/search?q=%22su34.glb%22&type=code)|4|
|文件引用|["WS10.blend"](https://github.com/search?q=%22WS10.blend%22&type=code)|1|
|文件引用|["al31.glb"](https://github.com/search?q=%22al31.glb%22&type=code)|0|
|文件引用|["su-34.blend"](https://github.com/search?q=%22su-34.blend%22&type=code)|0|
|文件引用|["su-27.glb"](https://github.com/search?q=%22su-27.glb%22&type=code)|4|

### 分支、旧提交与排除原因

- [xcvb85/Su-27](https://github.com/xcvb85/Su-27) 署名仓库维护者 xcvb85，README 提到原项目作者 Yanes Bechir。检查了 main、develop、feature/pbr 和 feature/sm 的许可，并复核 [历史提交 cf0f7f148742587de073007e0c5e167459c4d1ad](https://github.com/xcvb85/Su-27/blob/cf0f7f148742587de073007e0c5e167459c4d1ad/LICENSE) 的 GPL v3 文本。另查到 [PBR 分支合并记录](https://github.com/xcvb85/Su-27/commit/c40bb202f1f0f7c31eb476c128dd1d6157bfb143)。属其他模拟器整机包，排除。
- [yanes19/SU-27SK](https://github.com/yanes19/SU-27SK) 的 master 和[历史提交 3394b510d1f9293eb6025a7937f547487ffbd9d6](https://github.com/yanes19/SU-27SK/blob/3394b510d1f9293eb6025a7937f547487ffbd9d6/LICENSE) 为 GPL v2 文本。[Developer0607/SU-27SK](https://github.com/Developer0607/SU-27SK) 的 master 也载有 GPL v2 文本。属于其他模拟器包，未提取。
- [galuskoa015-byte/su34](https://github.com/galuskoa015-byte/su34/commit/70d38b29447a191cb7e876f26f65abd982fc72ff) 的 main 及初始提交 70d38b29447a191cb7e876f26f65abd982fc72ff 未找到根目录 LICENSE。[ANARCYPHER/SU-34](https://github.com/ANARCYPHER/SU-34) 的 master 是 Node 测试项目。[programmersd21/mini_flight_sim](https://github.com/programmersd21/mini_flight_sim) 的 main 为其他模拟器。这两者亦未查到根目录 LICENSE。
- [lizilong1993/shenji_agent 来源表](https://github.com/lizilong1993/shenji_agent/blob/2315ee3d91ed88e74f59c3baf8471f807a1b2ab2/situation3d/web/assets/models/CREDITS.md) 将 Jeyhun1985 的整机近似件标为 CC Attribution，未找到独立目标零件。[Finatticus/mklgame 许可表](https://github.com/Finatticus/mklgame/blob/746a4233862fc4142f289fabc859280ae92cbaa3/lotsgame/assets/shooter/units/LICENSES.txt) 将 manilov.ap 的 Su34 标为 CC BY 4.0，属于其他游戏的整机资源。仅核对署名和来源表，未提取或改制。
- 同名文件引用还包括无关场景、模组、项目文档和网页示例。检索范围内没有找到同时满足机型、独立部件、授权明晰和来源要求的可用素材。

### 外观参考

仅观察公开图片中的外壳色调、搭片印象与轮廓，未将照片作为纹理或交付图。机型外观按任务要求进行游戏化简化。

[歼-16 外观照片](https://k.sina.com.cn/article_1894445180_70eaf07c02000uhhw.html) · [歼-11B 照片](https://eng.mod.gov.cn/focus/2018-09/26/content_4825701_9.htm) · [歼-15 照片](https://eng.chinamil.com.cn/MEDIA/PhotosChina/8013836_6.html) · [苏-34 尾部照片](https://commons.wikimedia.org/wiki/File:Sukhoi_Su-34_on_the_MAKS-2009.jpg) · [苏-34 斜后方照片](https://onespotter.com/photo/RF-95845/5n5jKp.html)
