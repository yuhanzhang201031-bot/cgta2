# F28 · 素材与许可

## 原创内容

Puma、CV90、ZBD-04A、Warrior、K21、VBCI、Freccia、Ratel 20 八款逐款适用以下记录。

| 项目 | 记录 |
|---|---|
| 制作者 | 本次和平之翼 F28 任务，使用 Codex 生成 |
| 美术内容 | 车体网格、轮带外形、顶面剪影、局部装饰、原创翼标、车号笔画、程序色图及展台 |
| 外部模型、图像或贴图 | 0 项。未导入、描摹或拆取游戏资产 |
| 上游素材 URL 与固定提交 | 无第三方素材来源，不适用。交付为独立 ZIP，未建立或发布 Git 提交 |
| 许可与附加义务 | 本次原创交付未附加第三方模型许可、署名或相同方式共享条款。原工程与其自带依赖保留原有许可。不代项目方重新授予整站或品牌权利 |

## 检索顺序与理由

在查重后、开始建模前，先用 GitHub 仓库检索，再检索 GitHub 公开页面，检查候选目录、许可及特定条目是否有单独可修改的美术资产。八次定向仓库检索和两次通用仓库检索在本次结果中均没有返回候选仓库。表内公开页面检索为补充。未能核实合适资源才采用原创。结论限于本次可检索范围。

| 车型 | GitHub 仓库检索 | 公开页面检索 | 处理 |
|---|---|---|---|
| Puma | `"Puma IFV" "low poly"` | `site:github.com "Puma IFV" low poly .obj OR .glb OR CC0 game art` | 未核实到型号对应、来源和授权均明确的独立外壳 |
| CV90 | `"CV90" "3d model"` | `site:github.com "CV90" low poly blender .glb OR CC0 art model` | 检出 B 的项目说明，未确认可复用的独立视觉模型 |
| ZBD-04A | `"ZBD-04" "3d model"` | `site:github.com "ZBD-04A" game art model glb OR CC-BY` | 未核实到型号对应、来源和授权均明确的独立外壳 |
| Warrior | `"FV510" "3d model"` | `site:github.com "FV510" OR "Warrior IFV" CC0 glb blender model` | 未核实到型号对应、来源和授权均明确的独立外壳 |
| VBCI | `"VBCI" "3d model"` | `site:github.com "VBCI" CC BY .obj OR .blend OR gltf game art` | 未核实到型号对应、来源和授权均明确的独立外壳 |
| K21 | `"K21 IFV" "low poly"` | `site:github.com "K21 IFV" .obj OR .glb CC0 low poly art` | 未核实到型号对应、来源和授权均明确的独立外壳 |
| Freccia | `"Freccia" "3d model"` | `site:github.com "Freccia" IFV CC-BY .glb OR .blend game model` | 未核实到型号对应、来源和授权均明确的独立外壳 |
| Ratel 20 | `"Ratel 20" "3d model"` | `site:github.com "Ratel 20" CC0 model .obj OR glTF low poly` | 未核实到型号对应、来源和授权均明确的独立外壳 |

通用查询为 `"infantry fighting vehicle" "low poly"`、`"low poly military vehicles" CC0`、`site:github.com "low poly" military vehicles CC0 IFV models glTF`。排除仅有音效、清单或无关同名内容的结果。没有获取或执行其他游戏的行为程序。

### A · Polyfork 车辆目录

- 维护者为 Polyfork，GitHub 账号 lucas-martinic。固定提交为 `12376a11159a7bfb07c5b8aec9be8a943fd0be3e`。
- [车辆名录](https://github.com/lucas-martinic/polyfork-catalog/blob/12376a11159a7bfb07c5b8aec9be8a943fd0be3e/models/vehicles.md) 在该版本列出 294 项。复核条目名未找到上述八款对应外壳。
- [许可说明](https://github.com/lucas-martinic/polyfork-catalog/blob/12376a11159a7bfb07c5b8aec9be8a943fd0be3e/LICENSE.md) 对索引和所链接的素材分别说明。免费网格另有 CC BY 4.0 选项，按其分发需署名、链接许可并说明改动。不能由索引许可推断可再分发其模块源码或高清版。本包未使用任何条目，无承接义务。

### B · Ragnarok

- 仓库维护者为 Vejron。固定提交为 `5b528c6f072658bd06ce2b8ddea99fd2ee1d35c3`。
- [项目说明](https://github.com/Vejron/ragnarok/blob/5b528c6f072658bd06ce2b8ddea99fd2ee1d35c3/README.md) 提及 CV90 风格条目。该版本根目录 LICENSE 查询返回 404，说明中的其他素材许可不能证明这款独立车体允许修改和再分发。作者授权、车体单独许可及附加义务未核实，不采纳。没有下载车体或行为源码。

## 原工程已有的运行依赖

- [Three.js](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8) 由 three.js authors 维护。v0 锁定版本 0.186.1。已核对标签 r186 对应提交 `9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8` 的 package.json 版本与许可。
- [MIT 许可](https://github.com/mrdoob/three.js/blob/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8/LICENSE) 允许使用和修改。分发软件副本或实质部分时保留版权和许可声明。随附原文 THREE-LICENSE.txt。本包仅导入现有依赖，未打包框架、示例模型或 node_modules。
- Node、Playwright、Chromium 和 TypeScript 只用于本地开发或测试，未随包分发。展台使用系统字体，未嵌入字体文件。

