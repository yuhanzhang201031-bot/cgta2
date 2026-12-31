# 和平之翼 · F22 舰船静态外观

本目录独立提供朱姆沃尔特、美国级、独立级三体款的展示模型。三个外形按不同的船身、甲板和船楼轮廓绘制。没有内置第三方资产或网络请求。原游戏没有自动接入此目录。

## 运行纯美术预览

保留本包的路径，在装有 Three.js 0.186.1 的根目录下执行以下命令。需要 Python 3 和支持 WebGL 2 的浏览器。

```sh
python3 src/client/ext/f22/preview.py
```

访问 [本机美术预览](http://127.0.0.1:8022/src/client/ext/f22/preview.html)。可以用 `--port` 改端口，或用 `--modules /path/to/node_modules` 指向另一个已安装依赖的目录。本机服务只允许读取本组预览资源、检查模块和 Three.js 的两个运行文件。Ctrl+C 结束。

- 顶部切换三款，底部切换机位、细节等级或对照。拖动旋转，滚轮缩放，双击复位。
- “近 / 中 / 远”保留相同机位并切换网格，便于检查细节差异。“细部”单独改变取景。
- “v0”显示无对应型号的同场空景，空景由本次预览生成，未调用游戏或替用其他舰型。对照 ZIP 解压后可直接离线打开 index.html。
- 在预览控制台运行 `(await import('./verify.js')).checkF22()` 可检查九套网格、自动 LOD、错误输入与释放。此命令只调用本组模块。

## 美术 API

```js
import { makeF22, makeF22LOD, disposeF22 } from './src/client/ext/f22/index.js';

const model = makeF22('independence', 'near');
scene.add(model);
// 在展示结束时调用。请先移出另行添加的外部子物体。
disposeF22(model);

const exhibit = makeF22LOD('america');
scene.add(exhibit);
// Three.js 渲染时按相机距离自动切换。展示结束后调用 disposeF22(exhibit)。
```

可用 id 为 `zumwalt`、`america`、`independence`，手动三级为 `near`、`mid`、`far`。默认构建近景。自动版预建三档，默认在 32 和 76 个展示单位切换，两参数可覆盖。使用单档可降低常驻内存。正 Z 向前，正 Y 向上，水线 y=0，每艘约 12 个展示单位长，未按现实比例换算。

`forms.js` 定义三艘独立外形，`hulls.js` 和 `surfaces.js` 负责放样、斜面贴饰、舷侧分层及几何合批。入口返回静态 Three.js 对象，不修改场景全局状态。预览灯光、海面、界面只在 `preview.js` 中创建。查看 PROVENANCE.md 了解查重和许可，查看 ACCEPTANCE.md 了解本轮结果与边界。
