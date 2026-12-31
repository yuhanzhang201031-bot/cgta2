# F3 · 美术来源与许可记录

## 采用记录

| 外观 ID | 制作者 | 形式 | 第三方模型作者、URL、固定提交、许可、附加义务 |
|---|---|---|---|
| j20s | 和平之翼 F3 本次任务 · Codex 自制 | 原创外壳、镶边、虚构涂装和两档网格 | 均不适用 |
| j35a | 和平之翼 F3 本次任务 · Codex 自制 | 原创外壳、镶边、虚构涂装和两档网格 | 均不适用 |
| j15t | 和平之翼 F3 本次任务 · Codex 自制 | 原创外壳、镶边、虚构涂装和两档网格 | 均不适用 |

本次交付供用户在《和平之翼》中使用、修改和集成。没有引入第三方模型、游戏拆包资源、模型生成程序、图片、字体或运行时库。没有因第三方模型触发的署名、同许可、源码提供或 GPL 义务。本记录不改变 v0 及其他组的原有许可，不代用户向公众授予新许可证。已附的 credits.json 是本组来源条目，可供后续统一整理。

## GitHub 先行核查

2026-12-26 检查仓库名、说明和公开文件索引。要求能核实确切变型、模型自身允许使用和修改、来源清楚且不是游戏拆包。仅考察非功能性美术素材。记录反映当次检索范围，不代表全网不存在适用素材。

| 款式 | 仓库及文件检索用语 | 结果 |
|---|---|---|
| 歼-20S | `J-20S low poly`、`歼20S 模型`、`"J-20S" "glb"`、`"歼-20S" "blender"`、`j20s.glb`、`j-20s.glb`、`j-20s.gltf`、`j20s.obj`、`j-20s.blend` | 仓库和确切文件名无匹配。宽泛命中包括字典和数据条目，未确认可复用的双段外观模型。 |
| 歼-35A | `J-35A 3d model`、`歼35A 模型`、`"J-35A" "glb"`、`"歼-35A" "blender"`、`j35a.glb`、`j-35a.glb`、`j35a.gltf`、`j35a.obj`、`j-35a.blend` | 仓库和确切文件名无匹配。宽泛命中包括词典和资讯汇总，舰载名目也不能替代本款。 |
| 歼-15T | `J-15T 3d model`、`歼15T 模型`、`"J-15T" "glb"`、`"歼-15T" "blender"`、`j15t.glb`、`j-15t.glb`、`j15t.gltf`、`j15t.obj`、`j-15t.blend` | 仓库和确切文件名无匹配。宽泛命中包括项目说明、其他变型和本地化词条，未核实模型专项授权。 |

补查使用 `site:github.com` 加型号及 `"low poly" OR "CC-BY" OR "gltf" model`。搜索只返回模组记录及不相关条目，未采用。三组变型均在首次 GitHub 检索后自制，另补查了大小写和无连字符文件名。

### 排除的近似命中

下列固定链接仅用于审计，均未导入。只知道仓库所有者，无法确认相关模型作者。对这些提交的根目录 LICENSE 查询均返回 404，未能确认适用的模型改编许可，因此不推断许可和附加义务。

* [2wrr6c7mmj-jpg / eastasia-forces](https://github.com/2wrr6c7mmj-jpg/eastasia-forces/tree/e627feb49f0f6e25e6812ecd2118537f3acddcac) · `e627feb49f0f6e25e6812ecd2118537f3acddcac`。说明中的照片许可示例不能证实模型许可。未下载模型或生成程序。
* [GaeainCloud / LaViCDocs](https://github.com/GaeainCloud/LaViCDocs/tree/fbb3f70bf8b12a9258f5c3a87bfdda908be0cab1) · `fbb3f70bf8b12a9258f5c3a87bfdda908be0cab1`。命中的目录标注为舰载变型，与指定条目不符。
* [ludoviclabs-dotcom / Drones](https://github.com/ludoviclabs-dotcom/Drones/tree/0c49e88ea1df7d23e08954edb7af059ed7a07de5) · `0c49e88ea1df7d23e08954edb7af059ed7a07de5`。索引命中数据文件路径，没有可验证授权的独立美术网格。

## 仅验收环境

独立验证使用本机 Node.js、Chromium、Playwright 和由离线缓存提供的 Three.js 0.186.1（three.js authors，MIT，[项目主页](https://github.com/mrdoob/three.js)）。它们没有随包分发。可选适配器仅接收调用方已有的 THREE 对象，离线页面有自己的软件渲染器。
