# F35 · 三座海岛空港

这是《和平之翼》的独立三维景观候选。路径仅为 `src/client/ext/f35/`。每个入口都使用同一份场景生成函数。没有全局注册、仿真、碰撞、真实地理数据或外部联网请求。

| 新增外观 ID | 岛名 | 近看与远望 |
| --- | --- | --- |
| `f35-nacre-arc` | 珠弧环礁 · Nacre Arc | 断续沙洲围住浅水。贝壳形连拱窗顶沿岸展开，折线木栈桥连到四座水上小屋。 |
| `f35-rime-organ` | 霁柱岬 · Rime Organ | 深色石柱排列在崖脚，远处是白雪覆盖的山脊。红墙双坡顶客厅和林间小屋落在不同高度。 |
| `f35-terracotta-steps` | 赤瓷台 · Terracotta Steps | 海蚀拱下留有贯通的洞口。白灰拱廊、釉蓝穹顶、花盆和阶地村落组成另一条岸线。 |

## 查看

在已安装项目锁定版本 Three.js 的环境，从项目根执行下面的命令。预览服务只监听本机回环地址，默认选择空闲端口，不运行游戏入口或项目脚本。

```sh
node src/client/ext/f35/serve.mjs
```

打开终端打印的地址。可在命令后追加端口号。仅有本组 ZIP 时，先把它解压至独立空目录，进入该目录运行 `npm install --ignore-scripts --no-save --no-package-lock three@0.186.1`。然后运行上面的预览命令。浏览器需支持 WebGL 2。直接双击 HTML 不会启动本地模块服务。

- 底部选岛，右上角可切换全景、近看、俯看、远景模型和暖光。窄屏时按钮位于下方。
- 拖动旋转，滚轮或双指缩放。`R` 恢复全景，`H` 隐藏与恢复面板。
- `B` 在空海面和新增场景间切换。对照图仅说明新增物体是否挂载，不代表原游戏实拍。
- 在打印的地址末尾加 `?check` 运行几何自检。浏览器控制台显示面数，`JSON.parse(document.body.dataset.check)` 可读完整结果。
- 例如 `?island=2&view=close&lod=near&warm&clean` 打开赤瓷台暖光近看。岛序号从 0 开始。视图可选 `all`、`close`、`plan`，细节可选 `near`、`far`。

## 美术模块

```js
import { islands, createIsland, createIslandLOD, disposeIsland } from './index.mjs';

const model = createIsland(islands[0].id, { lod: 'near', sea: true });
scene.add(model);
// 离开展示后释放该组独占的几何和材质。
disposeIsland(model);

// 也可以让 Three.LOD 在两个细节级别之间切换。
const automatic = createIslandLOD(islands[1].id, { distance: 245, sea: false });
scene.add(automatic);
```

Y 轴向上，水面为局部 y=0。所有尺寸均为画面单位，不对应现实比例。默认海面延伸至场景外围，已有水面的展示环境可传 `sea: false`。宿主提供相机、半球光、平行光和可选阴影。只展示单一精度时调用 `createIsland` 可少占一份内存。模块不负责创建游戏菜单、控制相机或修改宿主场景。独立预览器中的相机和灯光仅供检查。

## 文件

- `index.mjs` 提供目录、创建及释放接口。`forms.mjs` 合并同类材料的静态面片。
- `coasts.mjs` 生成三种岸线、高差、地表颗粒、浅水和浪沫。`headlands.mjs` 生成柱石、拱洞、树丛、滩石及简化轮廓。
- `terminals.mjs` 是独立跑道布景、建筑、栈桥和装饰。`nature.mjs` 是已转换的 Kenney 素材数据。
- `serve.mjs`、`preview.html`、`preview.mjs` 提供隔离预览。`check.mjs` 是静态几何和资源释放自检。
- [素材来源与许可](SOURCES.md) 逐项列出提交与原文件摘要。[核对及验收](REVIEW.md) 记录基线、查重、测试数据与边界。
