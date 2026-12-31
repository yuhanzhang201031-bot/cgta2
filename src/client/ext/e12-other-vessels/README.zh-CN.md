# 《和平之翼》E12 民用船舶外观

本包在 v0 上新增三艘已有民船的外观细节，并提供两艘独立的历史风格静态船模。没有替换已有型号。全部文件位于 `src/client/ext/e12-other-vessels/`。接入现有游戏的改动仅保存在独立差异文件中，尚未应用到用户工程。

## 合并审阅

1. 将源码包按相对路径展开到 v0 工程根目录。仅展开文件时，现有渲染行为保持不变。
2. 核对 `src/client/render/workboats.ts` 的 v0 SHA-256 为 `a33b459292417a0d0466f14a1be97bc37839078cd44b9e0395f0f356f8c38821`，审阅本目录的 `workboats.v0.diff`。共三处变化，包括导入扩展、为指定三船跳过旧的下层侧窗循环，以及在组装网格前调用外观函数。若主合并分支已经修改此文件，应逐项检查上下文。
3. 在已装 v0 依赖的隔离工程中，可从根目录执行以下只读检查。

```sh
git apply --check src/client/ext/e12-other-vessels/workboats.v0.diff
node src/client/ext/e12-other-vessels/check.mjs
```

4. 经主合并方审核后，才在目标分支应用该差异。移除接入时，先反向撤销这三处适配，再移走目录。
5. 历史风格船模没有接入既有型号。展示场景可单独导入 `heritage.ts` 并显式选择档位。该模块无需现有民船的接入差异。

```ts
import { buildHarbourDisplay } from './heritage';

const display = buildHarbourDisplay('saffron'); // 也可选 'juniper'
scene.add(display.root);
display.setLOD('detail'); // 'detail' | 'near' | 'distant'
// 展示关闭时，释放本实例独占的材质和几何
display.dispose();
```

## 外观范围

| 对象 | 保留与新增 |
| --- | --- |
| Ternlight · sh_ternlight | 保留原分段护舷、天窗和艉部小艇，补齐橙色储物舱、卷帘、筏筒托架、船名字形和驾驶室玻璃 |
| Lantern Reef · sh_lanternreef | 保留原双脚门架、工作台和卷盘，新增窗式工作室、通风百叶、检修盖、筏筒和舷侧分色 |
| Borealis · sh_borealis | 保留原货箱、双烟囱和驾驶室窗框。上下舱窗随舱壁收分，消除原窗列超出前舱壁产生的悬空窗，增加极地区域配色、烟囱包边和前甲板舱盖 |
| Saffron · saffron | 原创历史风格沿海商船。深色船壳、双桅、四组舱盖、支索、木色驾驶室及带罩小艇 |
| Juniper · juniper | 原创历史风格港区支援船。青绿色船壳、前部货箱、开敞后廊、顶棚、长凳、护舷及小艇 |

全部模型沿用游戏视觉坐标。X 为横向，Y 向上，Z 正向为船艏，Y=0 为展示水线。现有民船直接使用 `buildWorkboat` 提供的原始轮廓、甲板高度和舱楼基准。新船以相同画面单位建模，Saffron 的外观基准长、宽为 96 和 15.8，Juniper 为 64 和 12.8，均为虚构美术参数。两艘静态模型的原点均位于水线中点。

细节采用索引网格、顶点着色和不透明分层窗面。三艘现有民船复用 `trim`，主体归入 `p`，小件归入 `dp`。文字由本地笔画绘制。没有新增纹理下载、每帧脚本、交互或功能动画。历史风格模型另有简化的远景轮廓。两种实现均不创建物理对象或网络实体。

## 文件指引

- `workboats.ts` 保存三款既有船的外观扩展，未知 ID 直接跳过。
- `heritage.ts` 保存两艘新增展示船和 LOD、释放接口。
- `paint.ts` 和 `fittings.ts` 分别保存顶点颜色几何、笔画及装饰组件。
- `check.mjs` 是离线几何回归检查，仅打包本目录与 Three.js 到内存。
- `SOURCES.md` 和 `DEPENDENCY-NOTICES.txt` 保存检索、授权和依赖声明。
- `ACCEPTANCE.md` 保存实测数据和未覆盖项。另一个图包解压后可直接打开 `index.html`，无需联网。

