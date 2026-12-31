# 和平之翼 F15 · 1910–1924 早期民航与竞速

八个原创静态模型，各有近景和远景。解压后只新增 `src/client/ext/f15/`。没有改动入口、载具表、共享资源、A/E 组或其他 F 组。没有发布。仅需预览时也可将本目录单独取出。

## 打开独立预览

在本目录打开终端。需要 Python 3.9+ 和支持 WebGL 2 的浏览器，测试使用 Python 3.12 和 Chromium 138。

- 完整项目已有锁定的 Three.js 0.186.1 时，运行 `python3 preview.py`。仅从项目的 node_modules/three/build 读取两个文件。
- 手中只有本包时，运行 `python3 preview.py --fetch-three`。此选项从 npm 读取锁定版本，核对原包锁文件的 SHA-512 和两个 JS 文件的 SHA-256，只在内存中使用。没有安装或写回依赖。
- 离线指定引擎目录可运行 `python3 preview.py --three /path/to/three/build`。Windows 可将 python3 换为 py。传入 `--no-open` 只显示网址。Ctrl+C 结束。
- 打开自动弹出的本地网页，或使用终端列出的回环网址。不要直接双击 HTML，浏览器的本地模块限制会阻止加载。服务只允许访问独立预览的五个资源和根地址，不对外监听。

上方主视图支持拖动、滚轮缩放。点下方展品或按左右方向键切换飞机。近景 / 远景可强制切换网格，斜视、侧面、俯视、正面、后侧会重新取景。选择 v0 查重可看原包状态说明。年份取相关公开展览节点，含 1913 年竞速与 1914 年客运事件，不统一表示首飞。1925 年不在本组。

可在网址末尾添加 `?id=f15-caproni&lod=near&view=hero`。视角支持 hero、side、top、front、rear，添加 `&clean` 可隐藏界面。

## 独立接入口

```js
import * as THREE from 'three';
import { catalogue, createF15, createF15LOD, disposeF15 } from './index.mjs';

const item = createF15LOD(THREE, catalogue[0].id, 36);
scene.add(item);
// 如果只需固定远景，可改用 createF15(THREE, 'f15-fabre', 'far')。
// 移出并回收该实例时调用 disposeF15(item)。
```

Y 向上，机首朝 +Z。使用任意美术单位，未作现实等比例校准。默认近远切换值 36 是可改的展示距离，带 8% 回切迟滞。每次创建的几何和材质独立持有。仅将本模块创建的独立对象交给 disposeF15。调用者若自行克隆并共享资源，应另行管理其生命周期。

网格用顶点色表现亚麻布、木面、金属和玻璃。近景按表面材质合批，远景合成单个网格。桨、轮、舱盖和支架均为静态造型。光照、阴影、相机、背景和界面仅存在于独立预览。没有真实设备功能、飞行行为或操作数据。

## 查重与验收

- [查重和范围](AUDIT.md) 附原包指纹、别名、误命中说明和外观判读。
- [许可和来源](SOURCES.md) 逐项标注 GitHub 检索及排除原因、公开外观参考和引擎许可。
- [验收记录](CHECKS.md) 给出最终三角面数和实际浏览器测试边界。原始指标见 mesh.json、render.json。
- 在已安装依赖的项目里执行 `node verify.mjs` 可复查网格、LOD 和释放。使用独立引擎目录时执行 `node verify.mjs /path/to/three/build/three.module.js`。测试使用 Node 24。

图包单独提供八张近远景对照卡、总览图和入口截图。没有为不存在的旧外观伪造游戏截图。
