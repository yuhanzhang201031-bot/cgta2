# A2-005　F-15A Eagle　外观候选

基线为普通版 Wings-of-Peace-V175M17-Source.zip，包内根目录为 wings-of-peace。原包 SHA-256 为 363d2c7bfcbc5e16d3bd6b7990d91b47a6b0eb9884798ea62cf81b5c5597edf2。制作时在独立副本检查了原包 2,345 个条目的 CRC。

## 合入方法

在干净的 M17 项目根目录，对交付目录中的「补丁.diff」先执行 `git apply --check`，再执行 `git apply`，两条命令均在末尾追加补丁的完整路径。此补丁包含独立新文件和视觉接入。若要逐项合入已有其他改动的版本，可以只从源码包取出 `src/client/render/eagleAExterior.ts`，再审阅包内「视觉接入.diff」的 6 处接入。两种方式择一。公用文件 models_air.ts 只交差异。

## 检视记录

图包中左侧是 M17 原版，右侧是候选。两个画面各为 1152 × 816 原尺寸 WebGL 输出，角度、视野、灯光、展示姿态相同。原厂涂装，关闭挂载，使用本地 Three.js 展厅。额外的 21 至 24 图用原包的 models_air.ts 还原基线，沿用其余未改动的模块。

| 项目 | 对照图 | 观察和取舍 |
|---|---|---|
| 轮廓 | 01–03、12、17–18 | F-15A 原来使用默认圆口，现复用项目已有的 F-15 折角图形。垂尾下方和两侧平尾根部增加渐缩外皮，填合可见空隙。 |
| 喷口外观 | 04、13 | 保留 G2 双喷口，调整其前方外表面的冷灰分色、分片和尾根过渡。 |
| 机翼和活动面 | 08、16、23–24 | 沿原曲面放置前缘、翼尖和检修线。保留活动面边界。偏转仰视时原有窄缝仍可见。 |
| 机腹与门板 | 06、14 | 绘制三处起落架舱门外表轮廓和接缝，未制作武器舱或挂载。 |
| 起落架 | 02、07、15、21–22 | 保留 M17 轮架和开合。原模型根据外皮自动贴合，主轮架与内侧门图形节点有高度变化。15 的前轮在画面中与远侧折角相叠，21 与 22 正侧视可见分离。只判断显示效果。 |
| 座舱盖 | 05、12、15、18、22 | 在原风挡和活动罩拆分之前绘制封边，让边线跟随已有开合。 |
| 涂装 | 01、05、11、16、18 | 原星条侧标移到前机身并随曲面贴合。蓝金带、三星与虚构 EA 005 尾号为本次美术选择。 |
| 近中远 | 01、09、10、19–20 | M17 只有近、远两套模型。中景以近网格缩小观察，19 和 20 在同一机位强制切换原有两套网格。保留远景色块与尾根，略去小字和细线。 |

## 本地验证

- Node 24.18.0，Three.js 0.186.1，Playwright Core 1.63.0，本机 Chrome 无头模式、SwiftShader。通过本机回环读取资源。使用 createModel('f15a', 'factory', false, false)，等待 glbJetsReady，使用 animateAir 原有展示变换。仅对单机模型取景。
- 新旧各检查 241 步展示变换，矩阵均为有限数，9 组记录点的起落架进度、座舱盖角度、副翼旋转分量一致。43 个具名或带角色的节点记录中，6 条与轮架和内门有关的记录仅局部高度变化，包含近远重复节点。
- 第一版复看发现远景机鼻叠面、主轮门线中断和垂尾内面色带缺失。修订后改为直接给机鼻原网格上色、将门线放在连续表面、补双面色带。独立只读复核覆盖 11 组，另外补拍 4 组遮挡视角。
- `npm run build` 返回 0，包含 `tsc --noEmit`、Vite 客户端、esbuild 服务端构建及预压缩。构建输出含原有源文件 ext/f10 模块默认导出、game.ts 动静态混合导入及大块体积提示。没有运行服务端、作战、联机、飞行或真实性能测试。
- 图 01 单次绘制从 41 次调用、34,560 个三角形变为 42 次、37,624 个。图 10 从 3 次、1,156 个变为 3 次、1,408 个。用户电脑有其他并发任务，第一次启动时默认端口已占用，展厅改用空闲回环端口。读屏有 ReadPixels 等待提示。这里记录的是指定视图的渲染计数，未测帧率、延迟和显存。
- 对照图包内「机位与计数.json」列出方向、观察中心、正交视宽、展示进度与计数。逐像素核对 24 张对照页的 48 个画面与原始展厅输出一致。

## 资产与许可

本次只增加原创程序化外皮、涂装和显示接入，作者为 OpenAI Codex（和平之翼 A2-005）。原创部分沿用项目方约定。未导入外部模型、照片、贴图、字体、第三方程序副本或来自其他游戏的资产。

- M17 的折角、机身基础网格、星条图形、画笔与原展示动画均归原项目。双喷口为 Dot G2 原创，出处见 `src/client/ext/g2-f15/SOURCES.md`。保留它们可以直接沿用原展示节点和材质。
- 起落架采用 M17 已有的 Codex M14 美术。其胎面来自 Codex 为 Zuujis 制作的 F-15 资产，已核对 CC0 1.0 和原署名。通用 F-15 整机没有在此版本中替换单座 A 型。原项目记录见 `src/client/ext/n-gear/SOURCES-M14.md`。[模型](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f/models/f15/f15.glb) · [署名](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f/CREDITS.md) · [许可](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f/LICENSE)
- 渲染依赖为 M17 锁文件中的 Three.js，three.js authors，MIT。[项目及许可](https://github.com/mrdoob/three.js/blob/dev/LICENSE)

### GitHub 先行检索

| 方式 | 关键词 | 结果 |
|---|---|---|
| 仓库 | `F-15A Eagle 3D` | 未返回匹配项 |
| 仓库 | `F-15 Eagle glTF` | 未返回匹配项 |
| 仓库 | `f15 fighter blender` | 未返回匹配项 |
| 仓库 | `F15 Eagle obj model` | 未返回匹配项 |
| 文件 | `F-15A.glb` | 未返回匹配项 |
| 文件 | `f15a.gltf` | 出现其他项目代码，未确认 A 型网格 |
| 文件 | `F-15 Eagle CC0` | 找到下列 E 型，授权不符 |
| 文件 | `F-15 Eagle CC BY` | 找到下列 E 型，授权不符 |
| 文件 | `F15 Eagle MIT low poly` | 返回文档和索引，未确认独立授权模型 |
| 文件 | `f15a.blend` | 未返回匹配项 |

另以 site:github.com 搭配 F-15A Eagle 3D model license OBJ CC BY、F-15 Eagle blender .glb CC0 MIT、F-15A low poly aircraft glTF texture CC-BY、F-15 Eagle copyright FGMEMBERS license 交叉查找。未核实到优于现有资产且同时符合机型和 MIT、CC0、CC BY 要求的 A 型整机。

- bohmerang 的 F-15E Strike Eagle 为 CC BY-NC-SA 4.0，型号、许可均不适用。[Nomadcxx 模型清单](https://github.com/Nomadcxx/sysc-Go/blob/66ec1d42eb6de8e2a592111d7dc634d61b29fc98/animations/models/README.md)
- FGMEMBERS/F-15 外观原作者 Enrique Laso，修改者 Richard Harrison。仓库有 GPL 文件，未证实外壳具有可单独采用的许可，排除。[原作者记录](https://github.com/FGMEMBERS/F-15/blob/ec74a747b5aac8b0f80d194b604d51c915168afd/f15-common.xml)
- wgw0/afterburner 文档涉及 C 型和 Kaboldy 绘制的 A 型 CC BY-SA 4.0 参考图。未取用模型或图纸。[出处](https://github.com/wgw0/afterburner/blob/master/docs/art/AIRCRAFT_PIPELINE.md)

