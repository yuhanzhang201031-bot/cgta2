# 和平之翼 · F13 外观档案

交付范围是 `src/client/ext/f13/`。两套新增外观均用顶点色和曲面生成，采用自定美术比例，机头朝本地 +Z，向上为 +Y。贴花、静止桨片、封闭短舱与背部椭圆饰块仅供观看。没有交互设备、内部结构、真实尺度、飞行逻辑或武器代码。未挂接主程序。

| 本组 ID | 外观 | 区分要点 |
| --- | --- | --- |
| `kj500` | 空警-500 · 云鹭 | 短鼻、高置平直翼、四组静态桨片、双侧尾片、松石色窄带 |
| `a50` | A-50 · 北辰 | 宽机腹、双层窗带、高置后掠翼、四只翼下短舱、T 形尾翼 |

E-3 按轮廓查重跳过。原版采用虚构名称 Horizon H-3，核查依据见 [查重和验收](REVIEW.md)。未增加 E-3 注册项或同轮廓换色版本。

## 查看和比较

1. 按 ZIP 内原路径解压。使用已有的 Python 3 和项目依赖 Three.js 0.186.1。预览不导入或启动游戏。
2. 在项目根目录运行以下命令。

```sh
python3 src/client/ext/f13/preview.py
```

3. 打开 [本机预览](http://127.0.0.1:8713/preview.html)。可切换外观、近远景、七个机位及“原版对照”。拖动旋转，滚轮缩放，双击恢复斜前视角。远景以同样构图放大展示，方便比较轮廓。
4. 若依赖另存于别处，可指定 `--three /path/to/three/build`。该目录需包含 `three.module.js` 与 `three.core.js`。端口占用时加 `--port 0`，以终端输出的网址为准。用 Ctrl+C 停止。

页面需要 WebGL 2。预览服务仅绑定到 127.0.0.1，只提供本组页面、脚本与两份 Three.js 运行库文件。没有 CDN、联网素材、模型下载或统计请求。请勿用双击 HTML 的方式运行 ES 模块。

## 模块接口

```js
import { f13Catalog, createF13Model, disposeF13Model } from './exterior.js';

const shell = createF13Model(f13Catalog[0].id);
scene.add(shell);
// 结束展示时调用
disposeF13Model(shell);
```

默认返回 `THREE.LOD`。传第二参数 `'near'` 或 `'far'` 可取得单独的 `THREE.Group`。`'auto'` 使用内置的距离切换与回差，适用于当前美术单位。预览页使用手动档便于直接检查。各实例独立持有几何体和材质，可单独释放。模块本身不创建浏览器窗口、灯光或全局事件。

## 复核

已具备 Python Playwright 及 Chromium 时，可在本组目录运行以下命令。也可通过环境变量 `F13_CHROMIUM` 指定浏览器路径。

```sh
python3 -B audit.py --output proof
```

`audit.py` 与 `preview.py` 使用相同的静态文件白名单。前者打开同一 HTML，在本组目录写入截图和 `silhouette.json`。可加与预览相同的 `--three` 参数。测试脚本不进入游戏，也不随外观模块加载。

[许可与来源](SOURCES.md)和[查重与测试记录](REVIEW.md)随本包提供。另交图包包含原版核查与新增结果对照、七视角近景、同构图远景及小屏预览。
