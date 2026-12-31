# 和平之翼 · F28 步战车外观

这一包在 `src/client/ext/f28/` 下新增八款独立静态外壳。五款履带式，三款轮式。原游戏没有登记这些外观，包内也不含替换文件。删除本目录即可移除本组内容。

## 查看实物

将源码 ZIP 按原目录解压到干净的 v0 副本。使用 Node.js 和项目已有的 three 0.186.1。在项目根目录运行以下命令，打开终端打印的本机网址。服务只允许访问展台、F28 模块和 Three.js 的两个标准构建文件。端口占用时把命令末尾加上 ` 0`，即可使用系统分配的空闲端口。按 Ctrl+C 关闭。

```sh
node src/client/ext/f28/serve.mjs
```

默认入口为 `http://127.0.0.1:4828/preview.html`。如果依赖放在外部，可把环境变量 `F28_THREE_BUILD` 指到已安装的 `three/build`。不需要启动主站或游戏服务。浏览器需支持 WebGL2 和 import maps。

- 侧栏选择车型，窄屏可横向滑动车型栏。右上切换近景与远景。拖动旋转，滚轮缩放，双击复位。
- 在入口后添加 `?sheet=a` 或 `?sheet=b` 查看每车的原版收录状态与两档同尺度渲染。八款在 v0 均未收录，故原版列给出文字核查结论。没有伪造旧图或拿其他车型代替。
- `?sheet=front`、`?sheet=side`、`?sheet=rear` 打开整组图录。
- `?check` 运行静态网格检查，结果位于浏览器的 `window.f28Results`。可选复验工具 `node src/client/ext/f28/verify.mjs` 另需 Playwright 与可用的 Chromium，可通过 `F28_CHROMIUM` 指定程序路径。它仅在本组 `review/` 目录下输出验收数据与 PNG。

## 外观接口

`index.js` 导出只读目录 `F28` 和三个构造、清理接口，`index.d.ts` 提供类型声明。示例只创建一个美术对象。

```js
import {createShell, createShellLOD, disposeShell} from './index.js';

const sculpture = createShell('puma', 'near');
const distantPair = createShellLOD('cv90');
// 使用完毕后分别清理
disposeShell(sculpture);
disposeShell(distantPair);
```

`createShell(id,'near'|'far')` 返回一个独立的 THREE.Group。`createShellLOD(id,threshold)` 返回 THREE.LOD，默认切换值 28 为画面空间选取的演示参数。两档使用相同的局部朝向与基面，+Y 朝上，+Z 朝前。近景采用 512 方形程序色图和单独的饰条、窗面，远景采用 128 方形色图与简化轮廓。每档合为 3 个静态网格，资源由各实例独立持有。构造完成后不需要模型专属逐帧回调。用 `disposeShell` 将对象从父节点取下并释放材质、图像和几何缓冲。

所有尺寸均为虚构美术坐标。轮带、标记、窗面、折面车顶及封闭短凸形均为固定装饰，无内部构造或可操作组件。未注册进主游戏，未添加碰撞、移动、瞄准、武器、装甲或性能逻辑。

## 随包记录

- `AUDIT.md` 列出基线核验、重复项及最终名单。
- `SOURCES.md` 和 `THREE-LICENSE.txt` 记录素材取舍和已有运行依赖。
- `ACCEPTANCE.md` 与 `results.json` 提供实际验证边界和逐帧结果。图包另有桌面、窄屏、三张图录与两张收录对照。

