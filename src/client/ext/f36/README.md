# F36　林缘与田垄

交付范围仅为 `src/client/ext/f36/`。模型以局部 Y 轴向上，不访问地图状态、游戏入口或共享代码。两种树以 CC0 网格为基础重做叶层，另外三种植物及土壤纹理为本组原创。可单独抽取一个物种或一块田。

## 查看

图包解压后直接打开 **F36.html**。支持 WebGL 2 的浏览器可以离线运行。切换七个镜头，拖动环视，滚轮缩放，双击复位，H 隐藏或显示界面。在“树样”切换“改前”看 CC0 入库网格，切换“改后”看适配版。其他镜头的“改前”保留相同的试验地和光照，关闭 F36 植被。图包的 **compare.html** 汇总静态实渲图。

源码预览仅依赖项目已有 Three.js 0.186.1。在包含这些依赖的源码树内执行以下命令，打开终端给出的回环地址。没有现成工程时，可在独立空目录安装同版本 three，把源码包按原路径解压在其下。无需运行游戏服务或项目构建脚本。

```sh
cd src/client/ext/f36
node verify.mjs
node serve.mjs
```

可选执行 `node offline.mjs`，使用 esbuild 0.25.12 打包单独的 `.review/F36.html`。该预览文件只收进图包。可选执行 `python3 extract.py <目录>` 从 SOURCES.md 所列的两个原始 GLB 重新生成 trees.mjs。默认已带几何表，无须下载。

## 在独立美术场景中取用

```js
import {createVegetation,patch} from './index.mjs';
import {makeFieldMaterial} from './land.mjs';

const kit=createVegetation();
const positions=patch('sunflower',{
  x:0,z:0,columns:6,rows:9,spacing:[.85,.46],seed:36,
  ground:(x,z)=>0
});
const lot=kit.plant('sunflower',positions,{distances:[9,29]});
scene.add(lot.mesh);
kit.update(camera); // 在相机或批次移动后、渲染前调用
// 可选将 makeFieldMaterial() 贴给一块自有 UV 方格，单独负责该材质的 dispose()
// 不再使用时调用 lot.dispose() 移除一批，kit.dispose() 释放全部批次和共享资源
```

- `patch` 返回局部位置、朝向（弧度）、尺寸、宽度和色调。提供可选的 ground(x,z) 回调决定根部高度。整块地不要共用一个覆盖数百米的批次。以 6 到 8 个局部单位划分草田，较大树群可适当放宽。
- `plant` 每批共享一份几何和图集。自动模式按批次中心选档，有进退阈值差。传入 `kit.update(camera,0)` 可强制近档，1 和 2 分别对应中、远档。远档作物和草不投影。静态模型没有风动或碰撞。
- `makeFieldMaterial()` 生成整方块的土壤底色和可重复的颗粒凹凸纹理。完整底色包括田垄、田间路与草地区分，适合单块 UV 0 到 1。它没有无缝拼接保证。`makeLand()` 与 `plantLandscape(group,kit)` 提供成套的虚构试验地示例。植被模块独立于试验地。
- `geometry(id,band)` 生成独立 BufferGeometry，调用者负责释放。颜色为线性顶点色。UV 对应 kit.atlas，需双面、裁切透明和顶点色材质。仅两款树支持 `source` 档作授权来源对照。
- `index.d.mts` 和 `land.d.mts` 提供 TypeScript 声明。开发预览使用局部的 serve.mjs 路由，只提供 F36 文件和 两份对应版本的 Three.js 模块。浏览器直接双击源码的 index.html 不能解析裸模块名，请通过 serve.mjs 或使用图包 F36.html。

## 实测单株几何

| 标识 | 外形与近景细节 | 近 / 中 / 远三角形 | 默认切换距离 |
|---|---|---:|---:|
| araucaria | 巴拉那松，长直干、烛台状分枝和多层针叶 | 4392 / 896 / 312 | 38 / 88 |
| cecropia | 号角树，带环痕的浅色干和下垂掌状叶 | 1538 / 268 / 94 | 30 / 78 |
| foxtail | 狼尾草，草丛和绒穗 | 320 / 60 / 6 | 6 / 19 |
| sunflower | 向日葵，心形叶、弯茎、螺旋籽盘和两层以上花瓣 | 358 / 28 / 6 | 9 / 29 |
| sorghum | 高粱，带中肋的长叶和直立红穗 | 178 / 36 / 10 | 8 / 24 |

采样、场景、限制与查重见 ACCEPTANCE.md。第三方来源、替换过程与保留义务见 SOURCES.md。
