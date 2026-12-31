# 和平之翼 · F7 幻影系列

三款独立静态美术候选。目录为 `src/client/ext/f7/`。预览和绘制不读取游戏逻辑、资源表或共享状态。没有修改菜单或存档，也没有发布。

| 展品 | 标识 | 素模识别点 | 原创配色 |
| --- | --- | --- | --- |
| 幻影 5 | mirage5 | 下收细尖机首、单弧舱盖、较窄三角翼和收束式尾部 | 砂岩迷彩，赭橙翼尖和闪电尾纹 |
| 幻影 4000 | mirage4000 | 宽背轮廓、短前翼、外缘折线与高尾 | 雾白底、红蓝翼纹和深蓝前翼 |
| 幻影 IV | mirageiv | 较长机身、分开的两处舱窗和向后展开的窄翼 | 银灰壳体，深浅金属面、金色窄带 |

## 启动独立展台

从解压后的项目根目录运行下列命令。需要现代 Node.js 和 three@0.186.1，测试采用 Node 24.24.0。可以直接复用已安装的项目依赖。单独试包时，可在 F7 目录内执行 `npm install --ignore-scripts --no-save --package-lock=false three@0.186.1`。

```sh
node src/client/ext/f7/preview.mjs
```

浏览器打开终端打印的回环地址。可在命令后加空格和端口号。页面只加载 F7 与本机 Three.js 模块，关闭服务用 Ctrl+C。请通过这个入口预览，直接双击 HTML 无法解析本地模块。地址后可追加 `?model=mirage4000&lod=near&stage=art&camera=rear`。

- 在右上选择款式。底部切换原版查重、同一新几何的素模与完成涂装。
- 拖动或在画布焦点下使用方向键，滚轮缩放。Home 恢复斜前视角。
- 可选正侧、俯视、斜前、斜后和底面。近中远档用相近取景展示，便于检查降面效果。
- `v0` 空展台仅记录未找到该款完整外观。图包按每款的 00 查重、01 素模、02 完成、03–06 多视角、07–08 中远景排序。

## 对接美术工具

```js
import { createF7, disposeF7 } from './src/client/ext/f7/index.js'
const display = createF7('mirage4000', 'near')
scene.add(display)
// 移除时释放该实例的资源
disposeF7(display)
```

每次调用生成新的 THREE.Group，正 Z 为前方，正 Y 为上。三款均为归一化展品，未按实物比例标定。使用 near、mid、far 选择静态细节档，未接入距离切档逻辑。独立模型不带相机和灯光，预览页另加环境反光和接触阴影。纹理在有 Canvas 2D 及 Path2D 的浏览器中绘制。无画布的 Node 仅生成基础色和网格。

查阅 SOURCES.md、audit.tsv 了解来源与查重过程。验收结果、边界和复核命令见 ACCEPTANCE.md。当前只交候选，移除本目录即可撤回。
