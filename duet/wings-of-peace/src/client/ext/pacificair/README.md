# 和平之翼 A8 · 硫磺岛空战

八架飞行状态的 Three.js 飞机，美日各四型。每型提供主模型和远景模型。贴图内嵌在 GLB 中，下载对应文件即可渲染，不需要 Draco、KTX2 或 Meshopt 解码器。

**先看外观**　解压后用支持 WebGL 2 的浏览器打开 ZIP 根目录的 `A8-preview.html`。该文件内嵌 16 个 GLB 和 Three.js，可断网打开。点击「全机型」查看阵容，点飞机进入单机检视。拖动旋转、滚轮缩放，方向键切换，Esc 返回总览。「转桨」用慢速演示转轴，「远景版」方便对比精度。各机在预览中独立取景，游戏模型保留米制大小。

**接入项目**　复制 `src/client/ext/pacificair/` 到客户端同名目录。运行时需要 `index.js`、所需的 `models/` 或 `lod/`、许可文件及可选清单 `aircraft.json`。预览 HTML、截图和 `authoring/` 可以留在开发环境。素材来源、作者、许可证和改动详见 [SOURCES.md](SOURCES.md)。

## 机型与预算

以下为每架模型的设计尺寸。三角面和标准材质的绘制调用按主版 / 远景版排列，不包含阴影或后期处理。

| 阵营 | 加载 ID | 机型 | 翼展 × 机长（米） | 三角面 | 绘制调用 |
| --- | --- | --- | --- | --- | --- |
| 美 | p51d | P-51D 野马 | 11.28 × 9.83 | 12,478 / 2,492 | 3 / 2 |
| 美 | f4u1d | F4U-1D 海盗 | 12.49 × 10.16 | 13,584 / 2,122 | 3 / 2 |
| 美 | f6f5 | F6F-5 地狱猫 | 13.06 × 10.24 | 12,868 / 1,954 | 3 / 2 |
| 美 | tbm3 | TBM-3 复仇者 | 16.51 × 12.48 | 13,946 / 2,064 | 3 / 2 |
| 日 | a6m5 | A6M5 零式五二型 | 11.00 × 9.121 | 12,714 / 1,936 | 3 / 2 |
| 日 | d4y2 | D4Y2 彗星 | 11.50 × 10.22 | 11,624 / 1,854 | 3 / 2 |
| 日 | b6n2 | B6N2 天山 | 14.894 × 10.865 | 13,046 / 1,988 | 3 / 2 |
| 日 | g4m2 | G4M2 一式陆攻 | 24.88 × 19.97 | 17,396 / 3,202 | 4 / 3 |

- 八个主模型合计 9,862,736 字节，107,656 个三角面。每架一张 2048 × 2048 JPEG 图集，独立高光座舱材质。
- 八个远景模型合计 781,424 字节，17,612 个三角面。每架一张 512 × 512 图集，座舱和机体合并，省略天线、座舱框、炮口等细节。
- 纹理下载后会展开占用显存。加载哪几架由场景决定。移动端编队建议先用 low，近景换 main。多架同型机可复用同一模板。
- 机体局部坐标为右手系，机头指向 −Z，机顶 +Y，右翼 +X。一个世界单位代表一米。原点位于机长中点附近的参考轴上。飞行物理和碰撞中心须按游戏设定另配。

## Three.js 接入

以下示例从 `src/client/` 引用。已用 `three@0.180.0` 及同版 addons 测试。浏览器模块需能解析 `three`、`three/addons/`，如使用现有打包器，请把模型和 JSON 当作静态文件原样复制到可访问目录。

```js
import { loadAircraft, disposeAircraft } from './ext/pacificair/index.js';

// scene、camera 和 renderer 由游戏提供。场景要有灯光或环境光照。
const lead = await loadAircraft('f4u1d', { quality: 'auto', switchAt: 130 });
scene.add(lead.root);

const wingman = lead.clone();
wingman.root.position.set(22, 2, 15);
scene.add(wingman.root);

function updateAircraft(dtSeconds) {
  lead.update(dtSeconds, 1050);
  wingman.update(dtSeconds, 980);
}
// 每帧渲染前调用 updateAircraft(dtSeconds)。

function unloadFlight() {
  wingman.root.removeFromParent();
  disposeAircraft(lead.root);
}
```

- `quality` 可选 `main`（默认）、`low` 和 `auto`。auto 同时加载两档，使用 THREE.LOD 在约 130 米切换，回切带 10% 滞后。按镜头视场、倍率和设备实测调节 `switchAt`。只加载单档可减少传输和显存占用。
- 默认从模块旁查找静态文件。若构建工具重写了模块 URL，可传入 `base: new URL('/assets/pacificair/', location.origin)`，这里用示例地址，末尾保留斜杠。清单用 `await getCatalog(base)` 读取。运行时通过 HTTP(S) 访问这些独立文件，直接双击预览 HTML 则不需要服务器。
- 每个 GLB 都能单独用 GLTFLoader 加载。机身节点为 `Airframe`，主版座舱为 `Canopy`。单发桨轴为 `Propeller`，双发桨轴为 `Propeller_L` 和 `Propeller_R`。围绕节点局部 Z 轴旋转即可。导出的 `bindAircraft(gltf.scene)` 可以接管已有加载器的返回值。模型没有内置时间线动画。
- `clone()` 复用贴图、材质和几何体，位置和转桨角度独立。需要个别涂装时先复制对应材质。等同批副本全部移除后再释放模板资源，避免其余飞机贴图丢失。

## 修改和重新导出

[authoring/types.js](authoring/types.js) 定义机身截面、主翼站位、尾翼、座舱、桨叶和机号。[paint.js](authoring/paint.js) 生成涂装，[aircraft.js](authoring/aircraft.js) 生成几何体，[glb.js](authoring/glb.js) 写入自包含的 GLB。Muster 上游函数整理在 [muster.js](authoring/muster.js)。这些文件仅用于制作。

```js
import { buildGLB } from './ext/pacificair/authoring/aircraft.js';

// 在浏览器中的编辑器或开发页面里运行。第二个参数传 true 即导出远景版。
const bytes = buildGLB('a6m5', false);
const url = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }));
const link = document.createElement('a');
link.href = url;
link.download = 'a6m5.glb';
link.click();
setTimeout(() => URL.revokeObjectURL(url), 1000);
```

重新导出需使用浏览器 Canvas。字体及 JPEG 编码器可能使不同浏览器的纹理略有差异。更换模型后请同步更新清单。离线预览中内嵌的是交付时的模型快照。

## 检查结果

- 16 个文件均通过 Khronos glTF Validator 2.0.0-dev.3.10，错误和警告均为 0。详见 [validation.json](validation.json)。
- 在 Edge 的 WebGL 2 环境中用 Three.js 实际解析了 16 个 GLB。检查包围尺寸与清单、三角面、绘制调用、转轴、克隆后的独立旋转，以及 50、150、112 米的远近回切。
- 对比八机的斜视、俯视、侧视、正视和远景版。测试桌面视口与 390 × 792 窄屏布局。同一制作环境下，附带的生成源码重新生成了 16 个文件，逐字节比对一致。

## 未完成部分和适用边界

1. 以硫磺岛及周边太平洋战区为游戏选型范围。机身尺寸和轮廓为近似设计，机号与识别带为游戏涂装。没有逐架核对特定日期、所属部队和出击记录，也不代表八型曾在同一场空战相遇。
2. 交付为收轮飞行外观。没有起落架收放、折翼、可动舵面、完整座舱内饰、驾驶员、弹舱、可投放挂载或损伤版本。座舱使用不透明着色模拟玻璃反光。天线、炮塔和炮口仅作外观，螺旋桨可转。
3. 未提供主游戏工程。本包没有改动主游戏或接入其物理、碰撞、武器系统。未在真实手机或目标多人场景测量帧率。实际显示效果会随游戏的灯光、曝光和色彩管理而变化。
