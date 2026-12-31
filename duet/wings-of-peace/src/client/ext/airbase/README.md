# 和平之翼 · 机场建筑图册 D2

独立的 Three.js 美术扩展，目录为 `src/client/ext/airbase/`。按托管 175 的前端扩展约定使用 ES 模块与 `index.d.ts`。导入时不创建场景、注册事件或启动动画。展台只陈列单件和少量比例参照物，不还原现实机场布局。

## 打开展台

将补丁按原路径解压到已有依赖的项目根目录。若此目录已有同名文件，请保留现有副本并单独比较。只需项目已有的 Three.js，验收环境使用 Node.js 24 和 Three.js 0.186.1。

```sh
node src/client/ext/airbase/preview.mjs
```

在支持 WebGL 2 的浏览器打开输出的 `file://` 地址。脚本仅把本目录的展示源码和本机的 Three.js 嵌入系统临时目录下的私有 HTML，不监听端口、不访问外部资源、不写入项目。临时文件可在验收后删除。直接双击源文件 `preview.html` 不会加载本地 ES 模块，请用上述命令。若已有独立静态美术预览环境，也可按项目根目录映射 `preview.html` 和已安装的 Three.js。无需启动游戏。

- 顶部切换英国、日本、摩洛哥、巴西的虚构建筑风格。下方依次选择机库、塔楼、地勤工坊、仓库、风向袋、边灯、标牌、行李车和装饰伞。通用小件不重复计算为四套。
- 拖动旋转，滚轮缩放，双击复位。聚焦画布后可使用方向键及加减键。右下角可环视、切换斜阳及复位。
- 展台初始为近景，可手选近、中、远或自动。自动时用滚轮拉远看切档。右上角显示主展件当前 LOD 和三角面数，不计台座与旁边的比例参照。
- 装饰伞可用滑杆、收拢、展开和循环查看两种形态间的过渡。循环只存在于展台。材质、色带、装饰线与伞面均为造型元素，不关联飞机、控制系统或物理状态。

## 藏品

| 选择键 | 虚构地点 | 造型 |
| --- | --- | --- |
| `gb` | 赤榆 | 红砖拱顶、奶油色压顶、阶梯立面 |
| `jp` | 青岬 | 非对称折板、侧高窗、木格栅与深蓝挑檐 |
| `ma` | 琥珀谷 | 暖色灰泥、叠拱、青釉几何纹带与攒尖顶 |
| `br` | 晴湾 | 锯齿采光顶、放射檐托、明黄色遮阳片与工坊 |

建筑类型为 `hangar`、`tower`、`service`、`warehouse`。通用装饰为 `windsock`、`beacon`、`marker`、`trolley`、`canopy`。前两类合计 21 件，均含三个可切换档位。模型由可编辑几何源码和两件 CC0 转换数据生成，无运行时文件请求。详见 [来源、检索与许可](./SOURCES.md) 和 [验收记录](./QA.md)。

## 单件接口

```js
import { createAirbaseAsset } from './index.js'

const model = createAirbaseAsset('hangar', { style: 'ma' })
artScene.add(model.root)
model.setDetail(0)
model.setDetail('auto')

const cloth = createAirbaseAsset('canopy', { detail: 0 })
artScene.add(cloth.root)
cloth.setPose(0.5)

// 展品移除时
model.dispose()
cloth.dispose()
```

上例中的 `artScene` 为调用方自己的美术场景。默认风格 `gb`，默认细节 `auto`。单件根节点是 `THREE.LOD`，近、中、远分别是 0、1、2。按场景距离切换并提供迟滞，手动档会关闭自动更新。每档按材质合并，远档压缩为单个网格。每个实例拥有几何和材质，`dispose()` 会从父节点移除并释放资源，可以重复调用。未为其他项目安装依赖或改写入口。

坐标为右手系，+Y 朝上、+Z 朝正面、+X 朝正面画面的右侧。地面物体的基准面为 Y=0，原点位于主体或地块中心，风向袋以立杆为准。装饰伞在独立空间以装饰线交点为原点，向 +Z 展示。建筑使用相同美术比例，约 1 个场景单位对应 1 米，非测绘数据。比例不代表真实设备参数。

## 文件

- `index.js` 与 `index.d.ts` 是唯一公共接口。
- `architecture.js`、`brazil.js`、`props.js` 和 `surfaces.js` 分别负责建筑、授权网格、装饰、表面与合批。
- `gallery.js`、`preview.html` 和 `preview.mjs` 只用于独立展示。
- `verify.mjs` 可用 `node src/client/ext/airbase/verify.mjs` 重跑几何和切档检查。
- `licences/` 保留 CC0 原文、作者记录和 Three.js 的 MIT 声明。
