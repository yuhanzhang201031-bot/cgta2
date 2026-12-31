# 和平之翼 · F29 云幕支援车队

本组提供六辆虚构防空支援车的静态美术外壳。所有姿态固定，色块、饰灯和羽冠等部件仅供展示。无角色、运动、武器或联网逻辑。唯一交付路径为 `src/client/ext/f29/`。

## 直接看车

1. 完整解压源码包，保留脚本与 HTML 的相对位置。用支持 WebGL 2 的桌面浏览器打开 `src/client/ext/f29/preview.html`，无需安装、编译、联网或启动游戏。
2. 点车型或按 1–6 选车。拖动旋转，滚轮或加减按钮缩放，按 0 复位。正面、侧面、后侧、俯视可逐一查看。切换车型会保留当前视角。
3. 近景与远景使用同一机位、朝向和画面比例，便于对比形状。夜色展示低照度材质，剪影隐藏地面和明暗细节。
4. 点“导出 GLB”保存当前车型和当前细节级别的静态网格。文件名含 ID 和 near 或 far。GLB 带材质，不带展台、镜头、地面、调色与预览灯光。

| ID | 名称 | 英文名 | 轮廓 | 配色 |
| --- | --- | --- | --- | --- |
| f29_swift | 绯羽 | Vermilion Swift | 双侧羽冠 · 四轮长车身 | 珊瑚红与象牙白 |
| f29_vault | 穹灯 | Vaultlight | 穹顶灯舱 · 六轮平板车 | 群青与黄铜 |
| f29_scute | 翠垒 | Jade Scute | 三层鳞甲 · 四组短履带 | 孔雀绿与柠檬黄 |
| f29_span | 虹桥 | Sunspan | 彩色拱廊 · 双舱宽体车 | 蜂蜜黄与深靛蓝 |
| f29_ray | 雪鳐 | Frost Ray | 折翼风筝 · 前滑橇后履带 | 雾白与冰蓝 |
| f29_glow | 紫萤 | Duskglow | 花瓣萤灯 · 后置宽滚轮 | 葡萄紫与杏橙 |

## 美术接口

`fleet.js` 生成网格与颜色分组。`glb.js` 输出二进制 glTF 2.0。`stage.js`、`preview.js` 与 `preview.html` 只负责预览。脚本以 F29 专用 Symbol 共享工厂。`index.mjs` 为可选模块入口，不向任何游戏目录自动注册模型。

```js
import { catalogue, build, glb, createShell, disposeShell } from './index.mjs'
const sample = build(catalogue[0].id, 'near')
const bytes = glb(sample) // Uint8Array
// 已有的独立美术工具可将自己的 Three.js 命名空间传入
const art = createShell(THREE, 'f29_vault', 'far')
// 预览结束且已从场景分离时释放
disposeShell(art)
```

坐标正 Y 向上，正 Z 朝前，正 X 指向车身左侧，最低顶点为 Y=0。尺寸为展示比例。各层分别生成，模型本身不含距离判断。网格按色块拼接，使用不透明材质，灯色为自发光外观。近景保留倒角、窗框、轮毂与装饰条，远景降低曲面分段并省略细件。几何审计可在本目录运行 `node audit.mjs`，仅需 Node 自带模块。

查重、候选许可和来源见 [ORIGINS.md](ORIGINS.md)。渲染、导出复验与限制见 [CHECKS.md](CHECKS.md)。图片在独立图包内。

