# 和平之翼 · F11 折潮

一架原创的六代机风格架空飞行器。视觉主题是海鸟折翼与瓷器金边。背部两条带状翼缘围出透空三角形，弧线向后折成两道脊。机腹用两层珐琅色收边，翼面绘有深蓝色「11」与橘红色点记。

## 直接看模型

解压并保持文件相邻，双击 `src/client/ext/f11/preview.html`，使用支持 WebGL 2 的浏览器。页面离线运行，只读取同目录的 `tidefold.js` 与 `viewer.js`。拖动或按方向键旋转，滚轮缩放，双击复位。可切换六个视角、三档细节、三套灯光和剪影。「v0 对照」展示原包名录与本次新增模型，无旧模型可作同机位对比。

## 资产

| GLB | 用途 | 三角面 | 材质组 | 字节 |
| --- | --- | ---: | ---: | ---: |
| tidefold-near.glb | 近看，完整镶线与几何纹样 | 43,078 | 13 | 1,005,348 |
| tidefold-mid.glb | 中景，保留双脊、主色边条与大块装饰 | 9,402 | 13 | 245,900 |
| tidefold-far.glb | 远景，简化曲面并保留双孔剪影 | 2,148 | 11 | 73,528 |

三个文件各含一个独立外壳，使用 glTF 2.0 标准材质，无外部依赖。任意美术单位，Y 向上，前端指向 −Z。玻璃效果采用不透明的着色表面。细微纹样为贴近外壳的独立面片，允许多层叠放。该作品仅用于实时展示。

## 作为独立美术资产加载

在支持 ES 模块的本地美术查看器中，可将 GLTFLoader 实例传给 `assets.mjs`。它返回已加载的场景，调用方选择细节层级和显示位置。示例只用于独立查看器。

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadTidefold } from './assets.mjs';
const shell = await loadTidefold(new GLTFLoader(), 'mid');
scene.add(shell);
```

`assets.mjs` 不会自行挂接机库或主场景。模块加载 GLB 时需支持同源资源访问的本地服务器或打包器。直接双击预览无需服务器。预览和 GLB 导出共用一份网格生成器，预览另有自定义展台光照，其他查看器的反光会随环境变化。

## 复核

- 在本组目录运行 `node bake.mjs` 可只读核对索引、法线、几何和三份 GLB 的逐字节一致性。使用 Node.js 20 以上的小端平台，无需安装依赖。
- 修改 `tidefold.js` 后可用 `node bake.mjs --write` 在当前模块目录重新生成三份 GLB。
- `ORIGIN.md` 记录查重与许可，`ACCEPTANCE.md` 记录实际测试和边界。对照图与 Blender 独立渲染图放在单独的图包内。

所有新增文件限定于 `src/client/ext/f11/`。未改共享目录、其他组、名录或原有游戏入口。
