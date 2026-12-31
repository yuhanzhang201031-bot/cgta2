# 和平之翼 · F25 深海剪影

本目录是独立美术候选包，包含六款虚构潜艇静态外观。每款有近景和远景两套网格。国别通过配色、徽纹和装饰线条表达。所有编号均为展品序号。外壳无现实比例、内部、功能设备或运行逻辑。

## 打开预览

解压后，用支持 WebGL 2 的浏览器直接打开 `src/client/ext/f25/preview.html`。保留相邻的三个 JS 文件。预览不依赖构建、服务器、网络或原游戏。

1. 在底部选择展品。用正侧、俯视和尾侧观察轮廓，切换彩绘、素模和剪影。拖动可旋转，滚轮可缩放。
2. 比较近景与远景。双击画布或选“复位”可恢复初始角度、倍率、彩绘和近景。键盘焦点在画布时，方向键可旋转，+ 和 - 可缩放，Home 可复位。
3. “导出 GLB”保存当前款式与当前细节层次的彩绘模型。素模和剪影是查看模式，不改变导出材质。包内已有 12 份经复验的 GLB，可直接使用。

## 展品表

| 编号 | 设计 | 标识 | 近景三角面 | 远景三角面 | 形态 |
|---|---|---|---:|---:|---|
| CN 01 | 青岚 / Qinglan | `f25-cn-qinglan` | 10616 | 848 | 轻弧背、内凹弯月尾、山纹侧带 |
| CN 02 | 丹霞 / Danxia | `f25-cn-danxia` | 10200 | 828 | 短厚方圆体、平冠、上扬双瓣尾 |
| US 03 | 卡斯卡迪亚 / Cascadia | `f25-us-cascadia` | 9240 | 748 | 细长等宽中段、直立前冠、短尾 |
| US 04 | 霞湾 / Emberbay | `f25-us-emberbay` | 10672 | 860 | 水滴首、低后冠、两侧长弧 |
| RU 05 | 拉多加 / Ladoga | `f25-ru-ladoga` | 11440 | 948 | 宽肩扁体、阶梯形长背、宽尾 |
| RU 06 | 塞维里娜 / Severina | `f25-ru-severina` | 9256 | 728 | 弓形背、前倾弯尾、下垂尾梢 |

## 使用文件

- `<标识>-near.glb`、`<标识>-far.glb` 是可单独导入的 glTF 2.0 二进制文件。每个文件有一个网格、一个金属粗糙度材质及一张内嵌 PNG。无外部路径、动画或脚本。近景图集为 2048 × 2048，远景为 512 × 512。
- `fleet.js` 保存六套轮廓、几何生成器、画布图集、可选 Three.js 接口。`index.mjs` 提供 ES 模块导出。传统脚本加载时使用 `globalThis.F25Art`。独立页面通过 `preview.js` 渲染，`glb.js` 负责导出。
- 原始顶点采用无量纲美术坐标，+Y 向上，-X 指向画面左方的艇首。GLB 根节点与 `makeThree` 均将艇首转至 -Z。手动选择 `near` 或 `far`。本组不设自动距离阈值。
- `check.mjs` 在本目录执行 `node check.mjs` 即可重算网格与二值剪影指标。无需 npm 安装。参考输出在 `checks.json` 中。
- `ORIGIN.md` 记录 v0 查重、授权核查与素材取舍。`ACCEPTANCE.md` 记录验收范围和限制。`SHA256SUMS.txt` 列出其余源包文件的 SHA-256。

有 Three.js 的独立展示页可以选用以下接口，调用者持有返回网格并负责移出场景、释放资源。预览页自身使用 WebGL 2，无需 Three.js。

```js
import { catalog, geometry, makeThree, disposeThree } from './index.mjs'
const arrays = geometry(catalog[0].id, 'far')
const model = makeThree(THREE, catalog[0].id, 'near')
scene.add(model)
// 展示结束时
scene.remove(model)
disposeThree(model)
```

未接入游戏菜单或注册表。现有探险艇和其他组内容保持原样。
