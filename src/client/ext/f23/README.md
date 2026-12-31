# 和平之翼 · F23　舰船外观

本包新增三套可独立查看的静态外壳。解压到 v0 的项目根目录只会增加 `src/client/ext/f23/`，不会自动注册到游戏。无需覆盖公共文件。

| 预览编号 | 美术 ID | 造型 | 近景 / 远景三角面 |
|---|---|---|---:|
| 01 | `f23-gorshkov` | 戈尔什科夫，护卫舰。低矮折面、收尖塔身和方尾 | 6,945 / 628 |
| 02 | `f23-kuznetsov` | 库兹涅佐夫。非对称外挑甲板、上翘的舰首和侧置舰岛 | 12,021 / 820 |
| 03 | `f23-slava` | 光荣级。分层红褐甲板、成对烟囱和透空双塔 | 9,257 / 1,124 |

“戈尔什科夫”在本包按护卫舰解释。编号、翼形标志、条纹和甲板图案均为虚构。没有内部结构、武器、操作系统或真实工程参数。

## 观看

在已经安装 v0 锁定依赖的项目根目录，用 Python 3 启动本包的预览页。也可以在独立环境里将 `--three` 指向已有的 three 0.186.1 包目录。

```sh
python3 -B src/client/ext/f23/preview.py --three node_modules/three
```

在支持 WebGL 2 的浏览器打开终端打印的本机网址。可切舰、选斜视 / 侧视 / 俯视 / 舰尾、手动切换近远景、拖动旋转、滚轮缩放及双击复位。按 Ctrl+C 结束预览。预览服务仅监听本机回环地址，仅返回本组的页面、五个美术模块与两个 Three.js 模块。无需启动游戏或联网加载素材。

可将以下查询串附到 `preview.html` 之后。省略 `clean` 可保留图鉴界面。

```text
?ship=f23-kuznetsov&view=bow&level=near&clean
```

## 在独立美术场景中使用

渲染模块从 `index.mjs` 导出，类型声明见 `index.d.mts`。下面的片段假设调用方已经建立 Three.js 场景和灯光。

```js
import * as T from 'three'
import { createShipLOD, disposeShip } from './src/client/ext/f23/index.mjs'

const model = createShipLOD(T, 'f23-slava')
scene.add(model)
// 移除时调用
// disposeShip(model)
```

- X 横向、Y 向上、+Z 向舰首。几何长度按约 100 个绘图单位归一化，三舰之间没有真实比例关系。
- `createShip(T, id, 'near' | 'far')` 只创建选中的细节层。近景含漆面、金属压边和玻璃三批网格，远景合并为一批。纯几何入口 `createGeometry` 返回非索引三角面坐标和线性顶点色。
- `createShipLOD(T, id, switchAt)` 返回标准 Three.js LOD。默认切换值 260 仅供预览比例参考，带 8% 回切迟滞。图鉴页固定相同构图切换两档，便于直接观察简化结果。
- `disposeShip` 会移除对象并释放本实例的材质和几何资源。各实例独立创建，避免跨场景共享可变状态。
- `studio.mjs` 中的海面、光照、投影与相机仅在预览页使用，模型模块不会导入它们。

## 复测及范围

在本组目录中执行下列命令。最后一行是可选的浏览器验收，需已有 Python Playwright 和支持 WebGL 2 的 Chromium。Node 需 22.2 或更新版本，生成的临时渲染都在本组目录内。

```sh
mkdir -p .review
node verify.mjs --three=../../../../node_modules/three --png=.review > .review/results.json
python3 -B check_preview.py --three ../../../../node_modules/three --out .review
```

系统另有 Chromium 时可给最后一条命令附加 `--chromium /path/to/chromium`。仅执行 `node verify.mjs` 可离线检查几何和 CPU 轮廓，省略 Three.js 层切换及浏览器验证。

查重、素材检索和授权见 `SOURCES.md` 与 `THREE-LICENSE.txt`，实测记录见 `ACCEPTANCE.md`、`results.json` 与 `browser.json`。图包另交。未接入或运行游戏，也未发布。
