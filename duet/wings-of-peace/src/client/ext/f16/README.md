# 和平之翼 · F16 飞行展厅

**先打开本目录中的 preview.html。** 整包解压后，浏览器从相邻的 data/offline.js 读取模型，双击即可看展。支持 WebGL 2，无需联网、安装依赖或启动游戏。顶栏可切换机型、原始灰模、近景和远景。底栏可切换斜前、侧面、俯视和斜后。拖动旋转，滚轮缩放，点击视角恢复取景。

1925–1939 年范围内选取 8 款民航、远航与竞速飞机。年份按机型或系列在本时期出现的年代标识，非特定涂装的启用年份。原始灰模使用去掉原贴图和模糊桨盘的上游外壳，显示改编前的来源。灰模不显示本组补充的装饰，也没有将其冒充 v0 旧图。远景为便于审查放大到相似构图。

| 年代 | 展示机型 | 本组 ID | 近景三角面 | 远景三角面 | 外观差异 |
|---|---|---|---:|---:|---|
| 1927 | Ryan NYP | `f16-nyp` | 14615 | 3136 | 窄身、高翼、双斜撑 |
| 1929 | Dornier Do X | `f16-dox` | 23026 | 6564 | 船体、横列六个舱座 |
| 1930 | Handley Page H.P.42 | `f16-hp42` | 50780 | 4654 | 上下不等长的双翼、双层尾翼 |
| 1931 | Macchi M.C.72 | `f16-mc72` | 11004 | 4444 | 双浮筒、交叠桨影 |
| 1932 | Gee Bee R-1 | `f16-geebee` | 16838 | 4435 | 桶形短身、座舱后移 |
| 1932 | Beechcraft Model 17 Staggerwing | `f16-beech17` | 35389 | 6131 | 下翼前伸、上翼后错 |
| 1934 | de Havilland DH.88 Comet | `f16-dh88` | 19709 | 3189 | 长尖机鼻、低翼双短舱 |
| 1934 | Lockheed Model 10 Electra | `f16-electra` | 61120 | 6722 | 双垂尾、并列圆形短舱 |

## 交付边界

本目录只有美术、独立预览和检查材料。v0 本身没有这些同型外观，没有改游戏名录、联网、共享文件或任何 A/E 组内容。翼上文字、配色、圆形轮毂与外露装饰是风格化处理。Gee Bee 用通用竞速机壳表现 R-1，不能据此做子型号鉴定。近远景合计 232481 与 39275 三角面，减面约 83.1%。远看时细线、玻璃边框和舷窗会简化，放大后局部呈折面。未做精确复原、功能建模或实机操作。外观不带飞行、输入、挂载、任务或战斗逻辑。

## 在独立 Three.js 展厅使用

data/ 中每个近、远 GLB 都自带贴图。坐标为 Y 向上、Z 正向为机头，近景翼展归一为约 2 个展示单位。index.mjs 是可选的隔离加载入口。它只返回一个 THREE.LOD 对象和清理函数，不在任何共享位置注册。以下片段适用于已有模块服务和 Three.js 通用加载器的独立展厅。

```js
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadF16Display } from './index.mjs'

const exhibit = await loadF16Display(THREE, new GLTFLoader(), 'f16-dox', 6)
scene.add(exhibit.root)
// 展品离场时调用 exhibit.dispose()
```

## 修改、重建和复测

所有命令从本目录执行。通常只需打开预览。修改外观时保留 originals/ 的 AC 源文件，编辑 bake.py。它只读外壳几何，绘制新纹理并重建 data/ 下的两个档位和预览数据。测试文件均把临时内容写到本目录的 .work/。没有附带第三方运行库。

- 本次重建使用 Python 3.12、NumPy 2.3.5、Pillow 13.0.0 和系统 DejaVuSans-Bold.ttf，命令为 `python3 -B bake.py`。
- 只读复核原包可运行 `python3 -B audit_v0.py /path/to/Wings-of-Peace-Merged-Source.zip`。原包不随本组分发。
- 使用可解析 gltf-validator 的 Node 环境运行 `node test_glb.cjs`。
- 使用 Playwright 1.62.0 和有 WebGL 2 的 Chromium 运行 `python3 -B test_preview.py`。可把 CHROMIUM 设为可执行文件绝对路径。添加 `--audit` 可跳过截图。
- 通过 `python3 -B test_three.py /path/to/node_modules/three` 独立复测模型加载与 LOD。浏览器请求由内存拦截，仅提供本组 GLB、入口与标准 Three.js 模块，不设监听端口。
- SOURCES.md 列明每个上游仓库、作者、提交、许可及义务。ACCEPTANCE.md 和 checks/ 给出查重记录、验收结果与限制。独立图包内的 compare.html 可并排查看相机画面。

**所有 8 件均包含 GPL 授权网格。** 先核对发行许可兼容性，再决定是否合并公开发行。
