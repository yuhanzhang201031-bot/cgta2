# 和平之翼 F34 · 燕草坡

一处虚构的乡野飞行俱乐部布景。日轮燕徽挂在双折顶木机库的门楣上，半开的青绿木门前有木箱与花篱。割草形成的条纹穿过山谷，草地上保留斑驳土色。晴昼可看门板、屋面和草叶，切到斜阳可看暖窗与长影。

新增内容仅在 `src/client/ext/f34/`。场景 ID 为 `f34.swallow-vale`，英文别名为 Swallow Vale。没有新增机型、地图条目、碰撞、导航、操控或其他游戏逻辑。所有位置和比例只服务于画面。

## 离线看图

将源码包按原路径解压至已有 v0 开发依赖的项目根目录。在该根目录运行以下命令。只需要本地的 Node.js、Three.js 和 esbuild，无需启动游戏、服务器或执行项目脚本。

```sh
node src/client/ext/f34/preview.mjs
```

用支持 WebGL 2 的浏览器打开终端输出的本地地址。脚本仅在本目录生成或更新 `F34-preview.local.html`。可离线双击这个生成文件。`preview.html` 是构建模板。可用下面的命令独立检查几何与细节切换。

```sh
node src/client/ext/f34/verify.mjs
```

- 选择「全景」「机库」「草跑道」「远眺」取景。拖动环视，滚轮或双指缩放，双击或 Home 复位。键盘方向键和加减键也可调整视角。
- 「看底景」保留本组制作的山、云、草地和草跑道，隐藏机库与近处配景。「看成景」恢复同机位画面。图包中的 01 和 02 是这一对照，不代表原游戏截图。
- 「切至斜阳」改变色温、窗色与阴影方向。近、中、远三档可以手选或跟随相机距离自动切换。面板中的三角面数是本次渲染提交量，包含阴影通道。
- 「净图」或 H 隐藏面板。H、Escape 或右下角「显示面板」恢复。桌面端将鼠标移至右下角即可看到恢复按钮。

## 美术接口

```js
import { createFieldArt } from './src/client/ext/f34/index.js';

const view = createFieldArt({ light: 'day', detail: 'auto' });
artScene.add(view.root);
view.update(camera);
renderer.render(artScene, camera);

// 改变相机后在绘制前再次调用 view.update(camera)。
// 也可调用 view.setDetail(0)、view.setDetail(1)、view.setDetail(2) 或 view.setDetail('auto')。
// 不再展示时调用 view.dispose()，会从父节点移除并释放本实例资源。
```

`rig: false` 可关闭自带灯光。自带天空和地表适用于独立美术场景，建议使用透视相机并保留足够的可见距离，示例见 `gallery.js`。局部坐标不绑定任何实际地点。导入入口本身不改宿主、不注册事件、不启动动画循环。当前实例仅构建实际使用的细节档，切换时会释放上一个档的几何和材质。

## 文件

| 文件 | 内容 |
| --- | --- |
| index.js、index.d.ts | 工厂、光照、自动 LOD、资源回收及类型 |
| mesh.js、hangar.js | 面片合批、机库、门窗、木作和燕徽 |
| valley.js | 纯绘制的草地跑道、色带山谷、云景、飞燕 |
| orchard.js、garden.js | 植物、草卷、花园与两件已转换的 CC0 几何 |
| preview.mjs、preview.html、gallery.js | 独立预览入口、模板和交互 |
| verify.mjs | 只运行本组美术的校验脚本 |
| [SOURCES.md](./SOURCES.md)、许可文本 | 查重范围、候选、来源、固定提交和附加义务 |
| [QA.md](./QA.md) | 验收环境、实际数据与未验证项 |

源码包不含生成页、第三方依赖、图片和项目其他目录。配图包独立提供实拍渲染和验收记录。
