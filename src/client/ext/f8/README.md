# 和平之翼 · F8 静态展品

四个新增外观，未改动已有机型。选择海鹞 FRS.1 作为“海鹞”的代表子型。每件展品都有独立轮廓、两档细节和四种共享于自身部件的材质。图案、数字和比例为本次展览设计。全部为非功能性的装饰曲面，未提供装备、内部系统、动作、工程参数或平台逻辑。

| 展品 | 本组 ID | 近景三角面 | 远景三角面 | 外观辨认 |
| --- | --- | ---: | ---: | --- |
| 幼狮 Kfir | f8-kfir | 43,472 | 2,124 | 岩沙斑块，小前翼，带折角的三角主翼 |
| 狮 Lavi | f8-lavi | 39,420 | 2,084 | 白底红蓝双线，高弧舱盖，宽前翼，截尖主翼 |
| 鹞 GR.3 | f8-gr3 | 44,060 | 2,124 | 苔绿斑纹，低舱线，细长黑鼻与下折翼梢 |
| 海鹞 Sea Harrier FRS.1 | f8-frs1 | 44,792 | 2,196 | 深蓝上表面、浅腹色，高舱线，圆钝鼻，红尾尖 |

## 打开本组展厅

把源码包按原路径解压。在已有 Three.js 0.186.1 的工作副本根目录运行以下命令。预览只使用 Python 标准库和本地 Three.js 两个模块，无需启动游戏或项目构建。

```sh
python3 src/client/ext/f8/preview.py
```

在支持 WebGL 2 的浏览器打开 http://127.0.0.1:8088/ 。若独立解压且没有项目依赖，可用下列命令指向已安装的 Three.js 目录。目录应含 three.module.js 与 three.core.js。如端口被占用，加 --port 0 并使用终端打印的地址。

```sh
python3 src/client/ext/f8/preview.py --three-build /path/to/three/build
```

点击机型和前斜、侧面、俯视、后斜、仰视按钮。拖动旋转，滚轮缩放，点任意视角复位。近景和远景使用同一画幅，便于检查轮廓与装饰取舍。点“原包对照”查看左侧查重结果，窄屏显示在上方。关闭终端服务用 Ctrl+C。

## 美术模块

collection.mjs 导出冻结目录 f8Catalog 和构造函数 createF8Shell，配套 collection.d.mts。调用方提供 Three.js 命名空间和本组 ID，返回独立 Group。示意如下。

```js
import * as THREE from 'three';
import { createF8Shell } from './collection.mjs';
const exhibit = createF8Shell(THREE, 'f8-gr3', 'near');
gallery.add(exhibit);
// 卸下并释放本实例的资源
exhibit.dispose();
```

远景传入 'far'。该接口仅生成静态外观，采用 Y 向上、机首朝局部 −Z 的美术坐标。没有全局注册、时间循环、菜单注入或自动距离切换。studio.mjs 专供预览。原游戏与 src/shared 均未修改。

## 验证记录

* 从 preview.py 的根地址进入，用 Chromium 138.0.7204.0 无头模式、SwiftShader 和 Playwright 操作页面。完成四机切换、五个固定视角、对照开关、两档细节、拖动和复位，发送了滚轮缩放输入。控制台无报错。仅加载根页、studio.mjs、collection.mjs、three.module.js、three.core.js。测试使用本机缓存中经核对的 Three.js 0.186.1。
* 29 张真实页面截图。桌面 1500 × 1000，每款 A 为 v0 查重结果和当前近景，B 为五视图，C 为同角度放大的远景网格。05-mobile 为 390 × 846 下的海鹞对照页，无横向溢出。原包中无四款目标的完整图形，A 页左栏来自静态核查，不伪造原版渲染。图像 SHA-256、状态和浏览器结果见 proofs.json。
* 在本目录用 Node.js 运行 `node verify.mjs`，或 `node verify.mjs /path/to/three/build/three.module.js`。8 组均通过有限坐标、法线及颜色、有效索引、零面积面、几何指纹互异、远景减面、包围盒接近、重复释放检查。geometry.json 记录面数及只含顶点位置和索引的几何指纹。
* 只做静态艺术评审。未运行混合游戏、全站构建或项目 TypeScript 检查，未接入正式机库。未测实机帧率、真机触屏和全部自由角度。远景省略翼徽、编号、密集接缝和部分描边。近景涂层和缝线采用薄曲面，极斜视角及放大时可能出现细线闪烁。没有验证封闭流形、连续无穿插或实物精度。未发布。

## 随包材料

AUDIT.md 与 v0-files.txt 为查重和只读检查范围。SOURCES.md 与 THREE-LICENSE.txt 为来源、授权和第三方声明。源码包保持 src/client/ext/f8/ 原路径。图包单独提供。
