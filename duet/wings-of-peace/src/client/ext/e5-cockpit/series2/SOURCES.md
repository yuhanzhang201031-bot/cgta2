# E5 第二批来源与许可

## 素材清单

- 唯一游戏底稿来自用户提供的私有 Wings-of-Peace-Merged-Source.zip v0，无公开链接。原件 21,972,211 字节、1,018 个 ZIP 条目。SHA-256 为 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`。保留原项目全部来源与使用条件。
- 本项目 E5 组原创的首批绘制基础用于衍生新目录内的网格生成、机械表、面板绘图和复验脚本。首批补丁 SHA-256 为 `2583aa790e2b50cf1e3321483966ff11f117b233bcd97d74ff3bfe510e711fe9`。为可直接在 v0 审核，这些绘制基础在第二批目录中独立提供，不导入或覆盖首批五个机型的构图。
- 第二批构图及图案由本项目 E5 组在本次任务中自建，无公开地址，遵从项目方安排，不另行声明开源许可证。英文字面 4 架由 `english.ts` 定义，俄语、法语与瑞典语共 4 架由 `europe.ts` 定义，中文 4 架由 `chinese.ts` 定义。逐一映射见 README 和 checks.json。
- 运行时只复用项目已有的 [Three.js](https://github.com/mrdoob/three.js)，three.js authors，MIT。分发含其代码的副本时保留版权及许可通知。随附 `THREE-LICENSE.txt` 与 v0 的 `licenses/three.txt` 一致。没有打包库本身。
- 英文、法文、瑞典文、俄文和简体中文使用系统字体栅格化，无字体文件。图包来自私有 v0 画面和自建样板的本地隔离渲染。无第三方照片、外部贴图、导入模型或其他游戏拆包。测试工具均未打包。

## GitHub 筛选

2026-12-26，第二批在设计前通过 GitHub 仓库搜索补查 `"analog instrument" "three.js" decorative gauges`、`"cockpit panel" 3D art static civilian`、`"dashboard" "three.js" analog clock`，每项最多 5 条，连接器对三项均返回空列表。范围限于通用静态仪表和装饰钟面。

同日首批的通用仪表检索也适用于本批。首批 GitHub 搜索词为 `"aircraft instrument panel" three.js`、`"analog gauges" "three.js"`、`"aircraft gauges" canvas`，另检索 GitHub 公开仓库页面与许可。以下仅记录候选，无一引入。

| 项目及作者 | 许可与附带义务 | 筛选结论 |
| --- | --- | --- |
| [Mikhus/canvas-gauges](https://github.com/Mikhus/canvas-gauges)，Mykhailo Stadnyk | [MIT](https://github.com/Mikhus/canvas-gauges/blob/master/LICENSE)，使用实质性副本须保留版权和许可声明 | 仅通用二维画布表，缺少所需立体结构与折面，未采用 |
| [townofdon/three-js-clock](https://github.com/townofdon/three-js-clock)，仓库维护者 townofdon | 从主页和文件列表未确认修改和再分发权，义务不明 | 单一时钟，授权证据不足，未采用 |
| [skyhop/flight-indicators](https://github.com/skyhop/flight-indicators)，作者未核实 | 页面未能读取，许可和义务未核实 | 仅为检索线索，未采用 |

新建原因包括既有画面坐标、每架不同折线、两级几何量和本地化静态图案要求。未使用来源不明的成品模型。

