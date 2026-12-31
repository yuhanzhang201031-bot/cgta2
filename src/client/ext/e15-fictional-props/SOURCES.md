# E15 · 来源与使用说明

本次三件饰章、星纹、丝带曲线、展台标志、配色、材质与环境光均由《和平之翼》独立 Dot E 组为本次任务编写。没有素材下载、拆包、临摹、第三方纹理、远程图片、字库嵌入或音乐。没有将候选库的许可套用到新作。新作交付给项目方，本包不替项目方声明公开授权。

## 采用记录

| 作品 | 来源与作者 | 处理 | 附加义务 |
| --- | --- | --- | --- |
| 流萤 / Firefly | Dot E15，见 [cameos.ts](./cameos.ts) 的第一组手绘曲线 | 自建扇形青绿饰带与十二瓣星纹 | 未引入第三方素材 |
| 绛霞 / Afterglow | Dot E15，同文件第二组 | 自建红金卷云与十瓣日纹 | 未引入第三方素材 |
| 月汐 / Moontide | Dot E15，同文件第三组 | 自建月弧、紫色波纹与八瓣晶花 | 未引入第三方素材 |
| 展台界面和虚拟布光 | Dot E15，见 [HTML](./index.html)、[样式](./exhibit.css)、[展台](./exhibit.ts) | 本地生成，仅引用系统字体 | 未引入第三方素材 |
| 游戏美术参照 | 用户提供 Wings-of-Peace-Merged-Source.zip v0，文件内 src/client/render/su35CanopyArt.ts 及 models_air.ts 的画面坐标注释 | 仅参考多层收边、渐变、清漆和坐标习惯。没有复用模型、参数或游戏代码 | 维持用户底稿原权属，不再分发 |
| Three.js 0.186.1 | [three.js authors，项目同版上游](https://github.com/mrdoob/three.js/tree/r186)，[MIT](https://github.com/mrdoob/three.js/blob/r186/LICENSE) | 沿用 v0 锁定依赖，仅以模块导入，包内无依赖本体 | 如分发 Three.js 副本或实质部分，保留版权声明及许可全文。已附 [实装版本许可](./THREE-LICENSE.txt) |

## GitHub 优先检索

检查日期 2026-12-26 UTC。只读取目录和文字说明。以下是与筛选有直接关联的命中。版本标识为 GitHub 返回的文件 blob SHA。记录中的许可只描述候选声明，不代表批准导入。对声明为 CC0 的素材，参见 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，允许复制、改作和商用，无强制署名要求。仍需核查具体文件的作者与权利来源，商标等其他权利不在这里另行授予。

| 作者与候选 | 许可与义务核查 | 结论 |
| --- | --- | --- |
| [kk497055 · Free Terminal Log Prop Pack](https://github.com/kk497055/free-terminal-log-prop-pack/blob/main/README.md) · 077a84f5974542c619cbd4e1b1d9578f8ed0ca05 | README 声明 CC0、无需署名，未标明版本 | 仅文本装饰，缺少三维造型，未采用 |
| [Kenney · Space Kit，Hidencod 目录](https://github.com/Hidencod/tge-assets/blob/main/README.md) · 0a32961d08edf687515f55eccc6f66d686eceae7 | 目录标明 Kenney、CC0 1.0、无需署名。[原站](https://kenney.nl/assets/space-kit) 本次检索受 robots 限制，未做逐文件授权确认 | 无法核实合适的双面星饰，未采用 |
| [Mint · free-3d-models](https://github.com/mintdotgg/free-3d-models/blob/main/README.md) · a49bc5e23989058c4b6ed567f2bd9a3af520192e | 目录声明 CC0 1.0，包含自生成和外部来源，逐件作者未核实 | 缺少满足设计和来源要求的具体候选，未采用 |
| [Quaternius · Modular Sci-Fi Megakit，TMHSDigital 索引](https://github.com/TMHSDigital/Free-Game-Dev-Assets/blob/main/catalog/3d/quaternius-modular-sci-fi-megakit.md) · 363fcd68d5ea96ae09c503d08727dfb5fb7e68d8 | [作者页面](https://quaternius.com/packs/modularscifimegakit.html) 标注 CC0，索引写明 CC0 1.0、无需署名 | 以场景模块为主，缺少本次饰章所需的双面纹样，未采用 |
| [ywchen0711 · prismwander](https://github.com/ywchen0711/prismwander/blob/main/README.md) · 3f635f39e762234fbe7d887cb4c4f2b4810d0d53 | README 显示为另一款游戏，单件许可和义务未核验 | 仅据说明排除，未打开、提取或使用游戏素材 |

**查询记录**

GitHub 仓库搜索词如下。零命中或不相关结果均未引入，也没有从其他游戏导出资源。

- `"sci-fi" props "CC0"`
- `"sci-fi" crystals assets 3d`
- `"sci-fi" decorations 3D assets CC-BY`
- `"sci-fi" props 3d assets`
- `"space kit" Kenney models`
- `"crystals" "CC0" 3D models`
- `"sci-fi" props blender pack`
- `"sci-fi" "CC0" assets 3d`
- `"sci fi asset pack" in:name,description,readme CC0 blender assets`
- `"crystal" in:name,description 3d asset license:cc0-1.0`
- `"Space Kit" in:readme Kenney CC0 Pack models 3D`
- `"sci-fi props" in:readme blender model CC0`

网页复核使用 `site:github.com CC0 sci-fi crystal decoration ornament decorative game assets original 3d models kenney sci-fi kit`、`site:kenney.nl sci-fi props space kit 3D CC0 license kenney`、`site:quaternius.com crystals gems license low-poly crystal shapes props CC0`，并核对了上表所列 Quaternius 页面和 Creative Commons 许可说明。
