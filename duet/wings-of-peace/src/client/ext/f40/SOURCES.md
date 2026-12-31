# F40 来源、查重与许可

## 唯一项目底稿

用户提供的 `Wings-of-Peace-Merged-Source.zip`，Library 版本 0。归档 21,972,211 字节、974 个文件、44 个目录。通过已物化的只读同版副本核对 Library 扩展属性与散列。文件 ID 按任务提供的记录列出。

- Library ID `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 文件 ID `file_00000000a7c09211ba12b1843fbc60a1`
- SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`

底稿是用户给出的工作文件。以下展示数据沿用原项目权利范围，未取得或授予底稿的独立开源再许可。没有下载或采用第三方模型、贴图、标记或字体文件。图案、色板、展厅、投影及材料适配逻辑为本次 F40 原创，供本项目使用和修改。禁止将本说明误作对用户原项目的开源授权。

| 样件与别名 | 美术依据 | 本组使用的部分 |
| --- | --- | --- |
| `heron` · Heron T-4 · Four-prop transport | `src/client/flightRoster.ts` 的外观名和 navygrey 色组，`render/models_air.ts` 的 transportBody、heron、civilHeavyDetails，`airkit.ts`、`heronSculpt.ts`、`heronObserverGlass.ts` | 虚构四桨运输机的壳面、翼面、短舱连接、观察窗。独立简化采样，省略内部与运动组件。与同名尾缀的其他展品无关 |
| Boatyard · 03 · 工作小艇 | `src/client/render/boatyard.ts` 第 31 行及第 84 行起的 style 3 装饰艇 | 只取 sh_petrel 附属的静态小艇造型、座板和顶盖。独立置中，省略母船、吊架、舷梯。无单独游戏 ID |
| Inspection cart · 巡检车 | `src/client/render/inspectionCart.ts` 的 cartMesh | 仅车身色块、顶盖、轮、玻璃及原有条纹。无单独游戏 ID。未取车的移动与互动 |
| 三类材质 | `src/client/render/atelier.ts` 的 surfaces 及 `textures.ts` 的外观色板 | 沿用 air、ship、ground 粗糙度和金属度分组。独立预览自行布光，原色是样件的底色参考 |

## 查重

首先核对 v0 内的皮肤 ID、名称、别名及几何来源。读取静态外观名录，未导入或运行混合游戏。15 个基础皮肤、6 个主题、22 个外观方案、5 个 Kestrel 专用皮肤共 48 个唯一 ID，逐个核对中文、英文、日文名称。去除标点、忽略大小写并做 Unicode 规范化后，新增的 16 个 ID、中文名和英文名均无同名。具体列表和输入文件指纹见 `audit.json`。外观上避开原有纪念人字纹、表演队布局、动漫立绘、红隼专用设计、旧展演花纹、迷彩及作战标记。

E1–E15 共 20 份既有源码交付包只核对目录、说明和验收元数据。没有导入它们的图案和模型。E1–E5 的分件及座舱、E6–E9 的历史和冷战展品、E10–E14 的舰车及 E15 的独立展示件全部排除。E11 在说明中引用了 boatyard 的公共工具，本组只取 v0 的装饰小艇。E12 的 Ternlight、Lantern Reef、Borealis、Saffron、Juniper 均未采用。不改 A/E 任何文件。查重范围不包括未提供的私有皮肤和后续未核验批次。

## 先查 GitHub，再绘制

GitHub 仓库查询词为 `"Wings of Peace" livery threejs`、`"Heron" aircraft livery CC0`、`"boatyard" tender livery 3D`、`"inspection cart" livery CC0`、`aircraft livery CC0`、`threejs airshow livery`、`aircraft livery license:mit`、`boat livery license:mit`。另用 `site:github.com` 配合 `aircraft livery CC0 models gltf civilian art paint kit`、`inspection cart 3d model CC0 airport cart livery`、`workboat livery 3D boat glTF paint CC0`。不取游戏拆包或许可不明的资源。

在结果里筛选了下列许可明确的候选。未查到能直接用于这三种虚构外壳并符合题材的图案。没有下载候选模型或把同轮廓计作新增型号。

| 候选与署名 | 许可、固定提交与义务 | 结果 |
| --- | --- | --- |
| [Elivh612 · blueprint-svgs](https://github.com/Elivh612/blueprint-svgs/tree/0387ab07f145fdc36a1dd5495d80d81b6443fb87) | 仓库 README 声明 CC0，不要求署名。提交 `0387ab07f145fdc36a1dd5495d80d81b6443fb87` | 飞机轮廓矢量图，缺少适配这三件样品的表面图案和 UV。不使用 |
| [zuujis-cc0 · opengameart-3d-art-9](https://github.com/zuujis-cc0/opengameart-3d-art-9/tree/027ac510f21e43fdf4ed3f8f8dd655de606e4fab) | 由 zuujis-cc0 汇编，原作者依 OpenGameArt 各条目。README 标明选用 CC0 1.0，不要求署名。提交 `027ac510f21e43fdf4ed3f8f8dd655de606e4fab` | 通用美术合集，未发现匹配项目专有展示样件的贴图。无入选单件，不使用 |
| [three.js authors · three.js](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8) | MIT，r186，package.json 0.186.1。提交 `9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8`。分发实质代码须随附原版权及许可声明 | 项目已有的外部依赖，仅适配和复测使用。未修改、未打包库实现。随附的 `THREE-LICENSE.txt` 与本机 0.186.1 许可一致 |

展示入口只用浏览器原生接口。测试工具为本机 Node、Python、Playwright 与 Chromium，未随包分发。无在线字体、外部贴图、遥测或后台请求。
