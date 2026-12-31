# F32 · 月翎 Moonplume

一件虚构外壳浮雕，ID 为 `f32-moonplume`。六片珐琅羽各有独立的上下缘、羽脊和收尾，月弧内收并包着一颗微光珠。近景可见细金线、断环、珠点和小星的光晕。远景保留六片主形、月弧和两道亮边，减少小纹样。两档和两种光照都属于同一件饰板。

## 打开独立预览

按原路径解压。已有 v0 开发依赖的工作区可在项目根目录使用 Node 运行以下命令。预览不需要启动游戏或构建全站。

```sh
node src/client/ext/f32/serve.mjs
```

打开终端打印的本机地址。选择「前后对照」查看同一块素面样板添加饰板的差异。切换日光、暮色和远近景，拖动或用方向键旋转。重置视角只还原姿态，保留选中的模式。远景同时拉远视图，便于观察较小画面中的轮廓。页面需要 WebGL 2。结束预览时按 Ctrl+C。

独立工作区也可以把已准备好的 Three.js 0.186.1 的 build 目录作为参数传入。该目录需包含同版的 `three.module.js` 与 `three.core.js`。此模式也适用于没有安装项目依赖的机器。示例中替换最后一个路径即可。

```sh
node src/client/ext/f32/serve.mjs /path/to/three/build
node src/client/ext/f32/verify.mjs /path/to/three/build
```

预览仅监听 127.0.0.1，按白名单返回首页、两个本组模块和两个 Three.js 模块。无远程资源、目录浏览、原游戏导入和文件写接口。三维样板、光照、轮廓图标与界面均由本组创建。素面图用于比较饰板有无，原游戏未提供这块样板。

## 仅供美术调用

```js
import * as THREE from 'three'
import {createMoonplume} from './moonplume.mjs'

const art = createMoonplume(THREE, {lod: 'near', radiance: .18})
presentationGroup.add(art.root)
art.setRadiance(.96)
// 移除此副本时
art.dispose()
```

- 几何所在平面为 XY，正面朝 +Z。坐标均为局部美术单位，没有现实比例。饰板以单面陈列为目标，背面和贴合面不作封闭实体使用。
- `lod` 接受 `near` 或 `far`。按画面需要选用其中一档。每个实例独立持有材质和几何，释放时会移出父组。
- `radiance` 为 0 到 1 的美术亮度。近景透明晕光采用加法混合，远景只保留发光材质。本体不创建灯光、时钟或事件监听，不修改场景环境。
- `moonplume.d.mts` 提供类型，`verify.mjs` 是独立几何检查入口。预览样板与交互只在 `preview.mjs` 内。
- 范围仅限本目录。未向任何既有型号挂接，未修改共用逻辑、A/E 组或游戏入口。无防护、碰撞或其它交互机制。

查重与来源见 [SOURCES.md](./SOURCES.md)，验证范围和图包索引见 [ACCEPTANCE.md](./ACCEPTANCE.md)。
