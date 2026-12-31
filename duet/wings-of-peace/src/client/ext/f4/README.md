# 和平之翼 · F4 外观展台

三个独立的静态美术候选。只新增本目录。解压源码 ZIP 到项目根目录即可保留原路径。v0 中没有同名目录。未自动注册到游戏、未发布，移走本目录即可撤下本组。

## 查看展品

使用已有 v0 项目环境中的 Three.js 0.186.1，或在独立空目录安装同版 Three.js。测试使用 Node.js 24。无需启动网站、开发服务器或主游戏。在解压后的项目根执行以下命令。

```sh
node src/client/ext/f4/serve.mjs
```

打开终端打印的本机网址。可选型号、前侧、俯视、侧面、后侧、仰视和近中远景。按“素模”可隐藏全部颜色和图案。拖动旋转、滚轮缩放，双击画面复位视角。Ctrl+C 关闭服务。直接双击 HTML 不会启动本机模块服务。展台需要 WebGL 2，所有资源来自本机。serve.mjs 只允许访问独立展台文件和 Three.js 的两个浏览器模块。

| 展品 ID | 独立造型 | 色彩和材料 |
|---|---|---|
| mig29k | 抬起的外翼与分段折线、宽翼根、内收的双尾翼顶缘 | 海雾蓝分块、珊瑚橙条带、深青镜面座舱 |
| mig35 | 平展削角的薄翼、低翼梢、向后延伸的背部与更长的舱盖 | 蓝灰碎片、薄荷色端纹、琥珀色舱盖 |
| mig31k | 更长的前部、方肩、两个分开的玻璃块与高直尾翼 | 霜银灰、深石墨、橘色肩线与冷色反光 |

所有标徽与字号都是虚构的展品图案。折翼为固定姿态。曲面使用任意展台单位，专门突出剪影。所有深色端面均封闭，无内构、挂载、活动机构、物理参数或现实平台操作逻辑。没有从 v0 复制机身曲面，也没有取用外部模型、纹理、商标或照片。

## 美术接口

```js
import { exhibits, makeExhibit, makeGalleryLOD, disposeExhibit } from './index.mjs'
const piece = makeExhibit(exhibits[0].id, 0)
const automatic = makeGalleryLOD('mig35')
// 将需要的对象放入独立 Three.js 展览场景。移除时分别释放。
disposeExhibit(piece)
disposeExhibit(automatic)
```

makeExhibit 接受 0、1、2，分别创建近景、中景和远景。展台采用手动切换，确保同框比较。makeGalleryLOD 返回 Three.js LOD，距离断点采用本展台的任意单位，留有迟滞。最终接入时仍需按实际相机和比例评审。近景含程序绘制的色块、拼线、字样、金属环与玻璃高光。中景减少曲面段数，使用低分辨率涂装，省略细纹。远景保留主轮廓和色区，省去纹理、框饰和细环。无 Canvas 的 Node 环境只使用基础色，浏览器验收使用完整着色。

## 复核

到本目录运行下列命令。几何检查只需 Node 与 Three.js。完整浏览器检查另需 Playwright 和可用的 Chromium，可用环境变量 F4_BROWSER 指定浏览器可执行文件。

```sh
node geometry-check.mjs > geometry.json
node verify.cjs
```

浏览器验证按实际页面按钮切换，写入 browser.json 和 proof/。交付图册另含大尺寸前侧、侧面和俯视图。geometry.json 和 browser.json 是本次结果。查重见 INVENTORY.md，授权及搜索排除项见 SOURCES.md，统计见 ACCEPTANCE.md。

