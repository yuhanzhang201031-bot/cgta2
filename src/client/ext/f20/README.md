# 和平之翼　/　F20 教练机与民用无人机

解压后直接打开 `src/client/ext/f20/preview.html`。支持 WebGL 2 的浏览器可离线查看，无需安装、联网或启动游戏。左栏选择型号，触屏窄屏可横向滑动型号栏。拖动旋转，滚轮缩放，双击恢复。可选择斜视、俯视、侧视、后视、仰视，手动切换两档 LOD 与暮色。

四款教练机和四款无人机共 16 个静态外观，采用独立轮廓。原版查重卡展示缺项依据。v0 没有同型号完整外观，故没有该型号的原版截图。对照包包括八张分机型查重与渲染图、八张入口截屏、一张手机宽度截屏、总览和 Three.js 验证图，共 19 张 JPG。

| ID | 候选 | 近景三角面 | 远景三角面 | 最低轮廓重合率 | 美术来源 |
| --- | --- | ---: | ---: | ---: | --- |
| f20-c152 | Cessna 152 | 23047 | 4451 | 97.24% | GPL-2.0 |
| f20-da20 | Diamond DA20 | 8046 | 3200 | 98.85% | F20 原创 |
| f20-p2006t | Tecnam P2006T | 33832 | 6921 | 97.01% | GPL-2.0 |
| f20-ask21 | Schleicher ASK 21 | 21755 | 4514 | 97.11% | GPL-2.0 |
| f20-phantom4 | DJI Phantom 4 | 6320 | 2140 | 96.93% | F20 原创 |
| f20-mm670 | Meteodrone MM-670 | 6532 | 2268 | 96.20% | F20 原创 |
| f20-ingenuity | Ingenuity | 10422 | 3118 | 93.57% | NASA 素材改绘 |
| f20-helios | Helios Prototype | 9932 | 3154 | 96.63% | F20 原创 |

## 目录和调用

- `f20.js` 只声明 F20Art 接口。每个 `mesh/机型-档位.js` 提供独立的静态网格，按材质分组，顶点色以 sRGB 存储。正 Y 朝上、正 Z 朝机头，按外接尺寸归一化，沿用本组美术单位。没有真实尺寸含义。近远景使用相同的中心和缩放。
- `preview.js` 自带独立 WebGL 2 展示，不需要 Three.js。机体表面为着色网格。玻璃为不透明高光，螺旋桨等均为静态。页面下方的软阴影为示意。无真实设备、操作或模拟功能。
- 可单独导入 `f20.js` 和目标的一个或两个网格文件后调用下方接口。函数返回新对象，不自行挂入现有场景。没有更改共用目录、注册表或 A/E 组。现有 `f20` 名称与本组 `f20-*` 候选不同。
- [素材许可](LICENSES.md)和 [GPL 正文](COPYING)随包。三款 GPL 外壳分别存放，公开整合前须核对分发义务。其他型号可逐个独立加载。

```js
import './f20.js';
import './mesh/da20-near.js';
import './mesh/da20-far.js';
const near = globalThis.F20Art.make(THREE, 'f20-da20', 'near');
const far = globalThis.F20Art.make(THREE, 'f20-da20', 'far');
// 从查看器场景移除后释放资源
globalThis.F20Art.dispose(near);
globalThis.F20Art.dispose(far);
```

## 可复验步骤

从本目录执行。已有完整网格，正常查看不需要以下工具。

1. `python3 -B build.py` 使用 Python 3 与 NumPy，根据四份可编辑外壳与四套原创造型重制 16 个文件。源数据为小端序。此操作会覆盖本目录内的同名生成文件。
2. `python3 -B verify.py /path/to/chromium /path/to/three/build --evidence` 使用 Python Playwright、NumPy 和 Pillow。将第二个参数指向 Three.js 0.186.1 中含 three.module.js 与 three.core.js 的目录。脚本只启动本页和独立 Three 渲染页，后者使用本地文件响应拦截。结果写在本目录下的 .work。省略 --evidence 可跳过截图。
3. `python3 -B audit.py /path/to/Wings-of-Peace-Merged-Source.zip` 只读校验并输出查重原始记录。现成结果见 [audit.json](audit.json) 和 [验收与查重记录](ACCEPTANCE.md)。
4. 仅在复核上游外壳时需运行 `python3 -B extract.py .work`。将许可页锁定版本的四个艺术文件保存到本目录 .work 下，文件名依次为 c152.ac、p2006t.ac、ask21.glb、ingenuity.glb。将 Three.js 0.186.1 的 examples/jsm/libs/draco/gltf/draco_decoder.js 作为 draco_decoder.cjs 放在同处，使用 Node.js 解压缩 NASA 网格。脚本先核对四个 SHA-256，再重建 shells。该步骤无需执行任何上游模型自带内容。

## 验收边界

只测试本组离线入口及独立 Three 场景。没有运行、修改或接入混合战斗游戏，未验证游戏菜单、飞行、联网、实际设备帧率、自动切换距离或公开构建。移动端为桌面浏览器的窄视口测试。皮肤、配色与简化是美术选择，颜色和比例不用于真实产品判断。

