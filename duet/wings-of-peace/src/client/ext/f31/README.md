# 和平之翼 · F31 民用车场

八辆二战时代风格的民用车，按运输、补给、工程三类设计。车名和造型为虚构美术设定，没有对应的真实车辆型号。每辆均为静态外壳。轮子、货物、灯罩、铲斗、线盘等都只作外观展示。

## 查看车场

将本组源码 ZIP 按相对路径解压到 v0 副本。已有 Python 3 和项目原有的 Three.js 0.186.1 时，从项目根目录运行下面的命令。

```sh
python3 src/client/ext/f31/preview.py
```

浏览器打开 [独立展台](http://127.0.0.1:53131/src/client/ext/f31/studio.html)，需要 WebGL 2。也可以单独解压本组，在命令后加 `--three /path/to/node_modules/three/build` 指向已安装依赖。端口被占用时加 `--port 0` 并用终端打印的地址。按 Ctrl+C 关闭本地服务。

服务仅监听 127.0.0.1，限定提供本组预览页面、样式、模块以及依赖中的 three.module.js、three.core.js。直接双击 HTML 无法解析这些本地模块。无需启动项目、联网下载素材或运行全站构建。

- 点击目录或按左右方向键切车。拖动旋转视角，滚轮缩放，复位回到近景前侧。
- 可固定前侧、侧面、后侧、俯视以及三档细节。对照时相机始终按同车近景构图，方便查找轮廓跳变。
- “查看 v0”隐藏新增模型，保留展台和机位。查重未发现这八款完整外观，原版一栏因此为空。对照图没有取用或运行游戏场景。
- [打开卷线拖拉机后侧中景](http://127.0.0.1:53131/src/client/ext/f31/studio.html?id=f31-wire&view=rear&level=1)。可选 `view=front|rear|side|top`、`level=0|1|2`、`base=v0`。
- [执行几何与 LOD 自检](http://127.0.0.1:53131/src/client/ext/f31/studio.html?check=1)。成功时浏览器控制台执行 `JSON.parse(document.body.dataset.checks)` 可查看八条数据。断言失败会抛出相应 ID 与检查项。

## 接入纯美术场景

```js
import { catalogue, makeVehicleLOD, disposeVehicle } from './src/client/ext/f31/index.js';

const model = makeVehicleLOD(catalogue[0].id);
artScene.add(model);
// 结束展示后释放本次创建的几何、共享材质与材质查找纹理
disposeVehicle(model);
```

- `index.d.ts` 声明了八个 ID。`makeGeometry(id, level)` 返回调用方管理的单份 BufferGeometry。`makeVehicle(id, level)` 返回已经配好材质的静态 Mesh。单档默认近景。
- `makeVehicleLOD(id)` 返回 Three.LOD。以近景包围球半径的 10 倍和 25 倍作为自动切换距离，回切滞后 9%。这两个比例仅供美术显示。展台使用正交相机和手动档位。
- 局部坐标 +Y 向上，+Z 为车头，最低点为 y=0。每档一个网格、一个材质。顶点色提供固有色，UV 选择四种粗糙度与金属感。展台另设摄影棚灯光与接地阴影。未向外部场景注入环境、灯光或阴影平面。
- `road.js` 和 `yard.js` 各提供四辆车。`geometry.js` 负责截面、网格和材质，`trim.js` 负责共用装饰。`cargo.js` 仅保存三个获许可模型的局部几何。
- 解压后不会自动注册到游戏。移除 `src/client/ext/f31/` 即可撤回本组。没有改动其他目录、地图、交通、玩家载具、碰撞、控制、共享数据或发布设置。

参见 [查重记录](DEDUP.md)、[许可与取材](SOURCES.md)、[验收记录](ACCEPTANCE.md) 和 [逐项实测](render-check.json)。车辆图板与页面截图单独打包。
