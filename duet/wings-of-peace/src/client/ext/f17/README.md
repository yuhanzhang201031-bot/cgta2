# 和平之翼 F17 · 1940–1955 苏联活塞机

八件新增的静态外观候选，范围仅为 `src/client/ext/f17/`。七件自制，一件采用 GitHub 许可的安-2 美术源改绘。每架有独立的近、远景网格，均为艺术化展示比例。无功能部件、真实尺寸、性能、操纵或作战数据。未接入游戏、未发布。

## 打开图录

在具有 v0 原依赖的项目根目录运行下列命令。只启动本地预览，不启动游戏。

```sh
python3 -B src/client/ext/f17/preview.py
```

用支持 WebGL 2 的浏览器打开终端打印的地址，默认是 http://127.0.0.1:8717/preview.html 。如果只解压了 F17 包，可用 `--three /path/to/node_modules/three` 指向已有的 Three.js 0.186.1 包目录。脚本不会安装依赖或访问外网，只提供白名单内的本组文件和两个已有的 Three 模块。直接双击 HTML 会受浏览器模块加载限制。

在目录点选机型，用五个视角按钮检查轮廓。按 1 到 8 或左右方向键切换，按 0 复位。拖动旋转，滚轮缩放。近远景采用一致的相机取景，便于对照。夜色切换背景和主光。

## 模型接口

```js
import * as THREE from 'three'
import { catalogue, createModel, createLOD, dispose } from './src/client/ext/f17/index.mjs'
const single = createModel(THREE, catalogue[0].id, 'near')
const exhibit = createLOD(THREE, 'f17-be8', 32)
// 将所选对象添加到自己的静态展台。移除时释放本组独占资源。
dispose(single)
dispose(exhibit)
```

+Y 朝上，+Z 为机头。模型单位没有现实尺度。默认切换距离 32 仅是 Three.LOD 的展台参数。各实例独立持有几何与材质。所有标识符使用 `f17-` 前缀，不注册到任何全局目录。七件原创机型在 `miniatures.mjs`，安-2 的网格与改绘在 `an2/`，公共造型工具仅供本组内部使用。

查重详情和复测办法见 [验收记录](ACCEPTANCE.md)，模型许可与检索依据见 [来源表](SOURCES.md)。**安-2 按 GPL-2.0-or-later 提供**，分发时须保留 [告知](an2/NOTICE.md)、许可与相应源。独立图包包含总览、逐机对照和真实界面截图。
