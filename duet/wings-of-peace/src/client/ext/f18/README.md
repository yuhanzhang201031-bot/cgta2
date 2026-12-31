# 和平之翼 · F18 德国活塞机

新增八架 1940–1955 年期间出现的机型。每架有独立的外形、座舱线条、展览涂装和近中远三级静态网格，仅在 `src/client/ext/f18/` 内提供。正式游戏的名录和入口保持原状。

## 打开隔离画廊

将源包按原路径解压到已有 Three.js 依赖的项目根目录。使用 Python 3，从根目录执行以下命令。

```sh
python3 -B src/client/ext/f18/preview.py
```

在浏览器打开终端打印的本地地址。也可单独解压，执行 `python3 -B preview.py --three "/本机/three/build"`，该目录应有 Three.js 0.186.1 的 three.module.js 与 three.core.js。无需构建或启动原游戏。服务器只监听回环地址，只提供画廊与以上两个库文件。按 Ctrl+C 退出。

底部可切换八架展品、六种预设视角和三档细节。鼠标拖动旋转、滚轮缩放、双击复位，左右方向键切换展品。选择“原版记录”可查看查重结论，“新增外观”返回模型。旧版没有对应的完整外观，图包左栏为空位记录。

## 供美术侧调用

```js
import * as THREE from 'three';
import { catalogue, buildF18, disposeF18 } from './index.mjs';
const exhibit = buildF18(THREE, catalogue[0].id, 'near');
scene.add(exhibit);
// 展览结束时
disposeF18(exhibit);
```

`catalogue` 包含八条只读记录。参数 `near`、`mid`、`far` 分别生成一套独立的 Three.Group。由调用方决定何时切换，画廊用手动切换方便同角度比较。+Y 向上，+Z 指向机首。采用无实物单位的展示比例，画廊按轮廓居中。玻璃用有色不透明反光材质，避免小物件透明排序问题。模型只用顶点色与曲面，无贴图或远程请求。

- `index.mjs` 与 `index.d.mts` 提供名录、各机独立造型和类型。
- `atelier.mjs` 生成曲面、分色、舷窗、线饰、静态桨叶及光泽。
- `outlines.mjs` 提供两件从 GitHub 许可模型改编的可编辑轮廓。请先阅读 `SOURCES.md` 与 `COPYING` 的 GPL v2 要求。
- `AUDIT.md` 与 `inventory.json` 记录原版筛查，`ACCEPTANCE.md`、`browser.json` 和 `geometry.json` 记录验证结果。

只交美术候选。没有游戏接入、操控逻辑、武器部件、可动机构、性能数据或真实工程结构。没有修改 A/E 组、共享模块、全局注册表或线上内容。
