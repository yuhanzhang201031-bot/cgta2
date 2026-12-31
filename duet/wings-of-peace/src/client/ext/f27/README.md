# 和平之翼 · F27 车体外观

本次增量只有一款原创外观，15 式（ZTQ-15）。99A、T-90M、豹 2A7 在 v0 中均有独立几何和涂装，E13 也已覆盖，故全部保留原状。查重证据见 AUDIT.md，素材检索和许可见 LICENSES.md，实测结果见 ACCEPTANCE.md。

## 查看美术样件

解压至已有 v0 源码目录，保留原路径。预览依赖 Python 3、支持 WebGL 2 的浏览器和项目所用的 Three.js 0.186.1。在项目根目录执行下列命令，然后打开终端打印的本机网址。

```sh
python3 src/client/ext/f27/preview.py
```

若依赖在别处，使用 `--three-build /path/to/three/build` 指向包含 three.module.js 和 three.core.js 的目录。无需启动项目或联网。用 Ctrl+C 关闭服务。双击 HTML 不能加载模块。预览服务器仅监听 127.0.0.1，只提供展示页面、本组美术模块和两个指定的渲染模块。

- 选择前侧、正侧、后侧、俯视或细节。拖动可旋转，滚轮可缩放，双击复位。画布聚焦后也可用方向键、加减键和 Home。
- 选择近景或远景，可以在同一机位比较两级造型。自动切换随视距改变。v0 原版显示空展位和目录核查结论，表示原来没有这款车体。
- 可选的独立检查为 `node src/client/ext/f27/check.mjs`。依赖在别处时，给该命令追加 three.module.js 的完整路径。

## 模型接口

```js
import * as THREE from 'three';
import { createType15 } from './src/client/ext/f27/index.mjs';

const exhibit = createType15(THREE);
scene.add(exhibit.root);
// 撤展时执行 exhibit.dispose()
```

根节点是 THREE.LOD，局部 Y 向上、Z 向前。近远节点分别标记为 lod 和 lodfar，各用一个不透明网格，共用同一个哑光材质和一张程序纹理。可选参数 switchAt 用于调整展台视距，坐标和距离均为任意美术单位。资源由调用方持有，释放接口可重复调用。多次展示可复用同一套几何与材质，最后统一释放。

车体由独立手绘截面和折面构成。上方采用封闭楔形体块，侧面加入渐变色沿、断续磨痕和双侧正读的 15 标记。前盖有原创翼纹，后部有带织带的软包。远景合并外侧板和轮带细节，保留色带、翼纹与软包的大体轮廓。

本包不注册游戏单位，不更改任何公用文件或其他组目录。仅提供静态展示外观，没有真实比例、武器或其他功能性系统。未接入或运行主游戏，未发布。
