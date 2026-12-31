# 和平之翼 · F24 舰船外观

本组新增三个独立的 Three.js 静态外壳，供美术预览或后续展示场景选用。展开源码包只会添加 `src/client/ext/f24/`，不会自动改变游戏菜单、资产表或现有舰船。没有接入主游戏，没有发布。

| 本组美术 ID | 显示名称 | 轮廓特征 |
| --- | --- | --- |
| `f24_izumo` | 出云 | 窄平甲板、切角艏缘与偏置的连续长舰岛 |
| `f24_queen_elizabeth` | 伊丽莎白女王 | 两座分离的舰岛、外挑宽甲板和单边向上弯曲的艏部 |
| `f24_horizon` | 地平线级 | 细长收尖船体、斜面前塔与后部架空装饰轮廓 |

## 本机预览

使用有 Python 3.10+、WebGL 2 浏览器和 v0 锁定依赖 `three@0.186.1` 的环境。无需运行项目的启动或构建命令。解压到原路径后，在项目根目录执行以下命令。

```sh
python3 -B src/client/ext/f24/serve.py
```

打开 [独立美术预览](http://127.0.0.1:8024/preview.html)。本地服务只绑定回环地址，固定提供五个 F24 文件和两个 Three.js 模块。若端口已用，可加 `--port 8025`。若依赖另存，可加 `--three /path/to/node_modules/three`。不支持直接双击 HTML 的 file 协议。

用上方按钮换舰，底部切换近景、远景、观察角度和海面或展台。拖动旋转，滚轮或双指缩放，双击复位。为了便于比较，手动切档时画幅保持一致。预览水面、地面和灯光均留在 `preview.js`，不会随船模导入。

## 只在独立展示场景中调用

```js
import {createF24, createF24LOD, disposeF24} from './src/client/ext/f24/index.js';

const staticView = createF24('f24_izumo', 'near');
scene.add(staticView);
// 移除时释放本实例的专用资源。
disposeF24(staticView);

const display = createF24LOD('f24_queen_elizabeth', 68);
scene.add(display);
// 展示结束后调用 disposeF24(display)。
```

`f24Catalog` 包含三个外观条目。`createF24(id, detail)` 返回独立的 Group，默认 near，也接受 far。`createF24LOD(id, threshold)` 使用 Three.js 的 LOD，阈值为展示空间单位，默认 68，远档设有回差。Y 向上、+Z 向艏、y=0 为水线。各舰按画面需要归一化，不表示真实尺寸和舰间比例。不要在多个实例间共享资源后分别调用释放函数。

## 核查资料

- `AUDIT.md` 记录唯一基线、同名排除和既有外观核查。
- `SOURCES.md` 与 `THREE-LICENSE.txt` 记录自制理由、检索记录和许可。
- `ACCEPTANCE.md` 与 `checks.json` 记录实际验证。另交的图包以 `00-v0-F24.jpg` 为总览。
- `check.py` 用于可选的离线复验。需 Python Playwright 和本机 Chromium。系统浏览器路径异常时可通过 F24_CHROMIUM 指定可执行文件。参数 `--three` 与服务一致，结果写入本组的 `.review/`。该目录不在源码 ZIP 里。

三艘都是以外观识别为目标的美术化表面。上部结构、色带、编号、窗格和甲板图案均为静态装饰。没有内部、武器模型、行动逻辑或现实工程资料。
