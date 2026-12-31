# 和平之翼 · F26 海上图志

本目录提供 1910 至 1940 年间六种战舰的独立静态外观。打开图包的 `00-atlas.jpg` 可以先比较各舰侧影。各舰对照页中，“原版”表示 v0 名录缺项，使用同机位空海面作说明。海面、灯光和倒影仅在预览页内绘制。

## 查看实物

在已装好 v0 开发依赖的工程根目录展开源码包。用 Python 3 启动专用预览服务。

```sh
python3 src/client/ext/f26/serve.py
```

在支持 WebGL 2 的浏览器访问 [本机预览](http://127.0.0.1:8026/preview.html)。点击舰名后选择“全貌”“舷侧”“近看”“远景”或“原版”。可拖动旋转，电脑滚轮缩放。小屏有两排舰名按钮。例 [扶桑局部](http://127.0.0.1:8026/preview.html?i=4&view=close)。结束时按 Ctrl+C。

如需与主工程隔离，把 `--three /绝对路径/node_modules/three` 加在命令后。该目录需提供 three 0.186.1 的原版 npm 内容。默认端口可用 `--port` 改变。服务只监听回环地址，按白名单提供七个 F26 文件和两个 Three.js 模块，不对外提供工程文件。双击 HTML 无法自动解析模块。不要启动游戏服务器来预览。

## 可单独用的美术模块

```js
import { buildF26, releaseF26, folio } from './src/client/ext/f26/index.mjs';
const display = buildF26(folio[0].id, 'near');
scene.add(display);
// 展示结束后
scene.remove(display);
releaseF26(display);
```

`buildF26` 返回独立 Three.js Group。X 横向，Y 向上，+Z 指向舰艏，Y=0 为展示水面。采用任意美术单位，不对应现实比例。LOD 由调用方传入 `near` 或 `far`。切换时可先建立目标组，再移除并释放上一个组。无帧更新、挂接点、碰撞、游戏注册或全局状态修改。错误 ID 和档位抛出 RangeError。模型可独立使用，不要导入页面专用的 `gallery.mjs` 到游戏内。

| 标识 | 舰名 | 主要识别特征 |
|---|---|---|
| f26-minas-geraes | 米纳斯吉拉斯 | 三脚前桅、两处分离的浅色烟囱、前后甲板高度差 |
| f26-danton | 丹东 | 内收舰艏、圆肩舰桥、三加二分组烟囱 |
| f26-viribus-unitis | 联合力量 | 饱满中段、高直双桅、紧邻双烟囱 |
| f26-nevada | 内华达 | 早期双曲笼桅、单烟囱、阶梯甲板 |
| f26-fuso | 扶桑 | 三十年代层叠挑台、高前楼与低后楼 |
| f26-nelson | 纳尔逊 | 前甲板留出长段，后部集中方形舰桥和宽烟囱 |

`folio.mjs` 保存轮廓与调色，`hulls.mjs` 绘制船壳、舷窗、漆痕和甲板，`topsides.mjs` 绘制桥楼、索具、小艇等上层装饰。`atelier.mjs` 负责合并网格、生成近景木纹与漆面纹理。`index.mjs` 分开安排六舰的可见体块。仅源码包中的文件进入工程。对照图 ZIP 不应解压到工程中。

查重证据见 [查重记录](DEDUPE.md)，素材及依赖见 [授权说明](SOURCES.md)，复验步骤、数字和边界见 [验收记录](ACCEPTANCE.md)。
