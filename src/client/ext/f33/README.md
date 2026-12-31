# 和平之翼 F33 · 瑶湾高层街区

本包只增加 `src/client/ext/f33/`。在工程根目录解压后，使用独立预览核对外观。没有替换 v0 楼群或挂接游戏入口。查重详情见 DEDUP.md，模型许可见 CREDITS.md，实测边界见 QA.md。

## 在本机查看

要求 Python 3、支持 WebGL 2 的现代浏览器和宿主原有的 three 0.186.1。请从项目根目录运行以下命令。

```sh
python3 -B src/client/ext/f33/serve.py
```

打开 [独立美术预览](http://127.0.0.1:7333/preview.html)。仅允许本机访问，只提供 F33 页面、必要的美术模块和 Three.js 的两个构建文件。服务不会启动游戏。按 Ctrl+C 退出。若宿主没在根目录安装 three，给命令追加 `--three /path/to/three/build`。要更换端口，追加 `--port 7340`。

- 机位选择器提供隔湾、俯视、双塔、街道、广场、反面和远空。拖动旋转，滚轮缩放，复位返回当前机位，H 切换控制面板。
- “暮色”切换天空、光照、水面和窗灯。“底模对照”保持街台和机位，显示着色替换后的 Kenney C、E 底模。此时禁用细节选择器。对照范围见 QA.md。
- 可用查询参数直接打开机位。例如 `/preview.html?shot=air&night&clean`、`/preview.html?shot=gate&lod=0`。支持 shot、night、before、clean、lod。图片包内 compare.html 解压后可离线查看同机位滑动对照。

## 美术接口

```js
import { createF33District } from './src/client/ext/f33/index.js';

const district = createF33District({ lod: 'auto', night: false });
artScene.add(district.root);
district.setNight(true);
district.setLOD(1);
district.setLOD('auto');
// 移除街区时
district.dispose();
```

接口声明见 index.d.ts。主模块只创建一棵带三档细节的 THREE.LOD，不访问 DOM、网络、真实地图、全局场景或游戏状态。原点在地坪中心，Y 向上，外框约 282 × 197 场景单位，最高处约 201.21。阈值按场景距离设计，改变整体比例时应一并复核。夜灯由 setNight 调整，环境光、反射贴图和阴影由宿主管理。stage.js 仅供预览，包含自制环境贴图、雾、水面和镜面反射，挂接美术组时无需引入。

- mesh.js 负责按材质归并三角面、法向和 UV，kenney.js 为两份经校验转换的 CC0 网格。
- architecture.js 与 street.js 构建外观。finishes.js 生成玻璃、店面、百叶、局部亮窗、混凝土、金属、路面及绿化材质。
- 默认创建三档几何，渲染时只显示一档。setLOD 允许 0、1、2 或 auto。dispose 解除节点挂接并释放本实例拥有的几何、材质和纹理。不要直接释放外部场景和共享资源。

## 复查

verify.py 为可选的独立入口验收，另需 Playwright Python 和 Chromium。默认只在终端打印测试，增加 `--capture` 在 F33 的 .checks 下生成截图与记录。可指定 `--chromium /path/to/chromium` 与 `--three /path/to/three/build`。

```sh
python3 -B src/client/ext/f33/verify.py --capture
```

如需复核底模转换，按 CREDITS.md 取得两份原始 GLB，进入 F33 目录，以 C、E 顺序执行 `python3 -B bake.py /path/to/C.glb /path/to/E.glb`。会校验两个哈希并重建本目录的 kenney.js。正常预览无需原件、下载或重新转换。
