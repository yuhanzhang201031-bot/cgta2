# 和平之翼 · F10 试验与概念外形

解压源码后，直接用支持 WebGL 2 的浏览器打开 `src/client/ext/f10/preview.html`。文件之间的相对位置要保持不变。展台使用本地脚本，无需服务器、联网、安装软件包或启动游戏。

## 看外观

下方四个缩略图可切换型号。拖动模型旋转，使用滑块或滚轮缩放。按左右方向键切换，Home 复位。六个视角会自动调整取景，选择“剪影”可去掉颜色与光影，选择“素模”可查看几何转折。右上角可查看 v0 查重记录。

| 展示 ID | 型号 | 近景三角面 | 远景三角面 | 独立造型 |
| --- | --- | ---: | ---: | --- |
| f10-x32 | X-32 | 2,792 | 576 | 厚短机身，宽下颌与连续三角翼，橙色斜带 |
| f10-x35 | X-35 | 2,992 | 704 | 长翼试验构型，分离尾面和双侧折面，蓝色展翼纹 |
| f10-yak141 | 雅克-141 | 3,224 | 768 | 狭长高背、双尾梁和中部留空，蓝灰切色 |
| f10-su75 | 苏-75 | 2,084 | 544 | 扁平前段、连续折面和外张 V 尾，青绿色翼尖 |

选择近景或远景，可在同一缩放比例下检查简化效果。自动模式按预览缩放切换，低于 56% 进入远景。近景保留弧形罩框、外壳刻线、展览编号和印花，远景减小轮廓分段并省去细碎装饰。展台主光、环境色、投影、玻璃高光与轮廓光在 `stage.js` 内实现。

## 独立调用

`sculptures.js` 提供造型、纹理和可选 Three.js 转换。经典脚本通过 `globalThis.WingsF10` 访问，模块调用使用同目录的 `index.mjs`。所有造型为无量纲展示造型，+Y 朝上，+Z 指向前端。没有挂钩、公用文件修改或自动注册。

```js
import {catalog, build, makeThree} from './index.mjs'

const mesh = build(catalog[0].id, 'far')
console.log(mesh.triangles, mesh.parts.length)

// 下列示例假定浏览器纯美术场景已提供 THREE 和 scene
const display = makeThree(THREE, 'f10-x35', 'near')
scene.add(display.root)
// 移除时调用 display.dispose()
```

- `build(id, level)` 生成位置、法线、索引、sRGB 颜色及 UV 的类型化数组，按外壳、玻璃与金属着色分组。UV 原点在左上，负 UV 表示纯色。可在 Node 中单独生成。
- `paint(id, level, canvas?)` 返回本地绘制的 2048 或 512 方形图集。若不传画布，使用浏览器的 Canvas 2D。字样、标记、装饰线均由矢量路径生成。
- `makeThree(THREE, id, level)` 在浏览器生成一组显示网格，使用调用方的标准材质渲染环境。每次创建只分配一个外观图集，可通过 `dispose()` 撤离并释放。显示光照取决于调用方场景。两级分别传入 `near`、`far`。

## 本地复核

在本目录运行 `node verify.mjs` 可核对八份网格，运行 `python3 audit.py /path/to/Wings-of-Peace-Merged-Source.zip` 可只读重查指定 v0。验收及边界见 [CHECKS.md](CHECKS.md)，许可与检索记录见 [SOURCES.md](SOURCES.md)。

这里交付四款独立静态美术候选。编号和色带为展览设计，深色区域是封闭表面。未制作内部装置、真实工程数据、操作逻辑或任何武器内容。未改动 A/E 组、共享目录、游戏入口或资源清单，未执行混合游戏程序，也未发布。
