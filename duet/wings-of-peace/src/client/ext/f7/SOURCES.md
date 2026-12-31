# F7 查重与许可记录

## 唯一起点

Wings-of-Peace-Merged-Source.zip v0，21,972,211 字节，974 个文件、44 个目录。只读核对原始 ZIP 的身份与摘要，未整站解压或运行。原包没有 src/client/ext/f7/。

- Library ID `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 指定文件 ID `file_00000000a7c09211ba12b1843fbc60a1`
- SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`

## 名录与几何筛查

检查 ZIP 文件名和 67 个外观名录、形状数据、美术分支、展示页及许可文件。audit.tsv 列出路径、各文件 SHA-256 和幻影家族命中行号。提取可读标签时去掉长编码串，对大小写、全半角、连字符、下划线及空格变体做归一。原包未列出独立 .glb、.gltf、.obj、.fbx、.dae 或 .stl。重点核查由代码生成的外壳，未导入或执行原游戏模块。

| 目标 | 筛查名与近似写法 | 结果 |
| --- | --- | --- |
| 幻影 5 | Mirage 5、Mirage V、Mirage 5F、Mirage Five、Mirage5、M5、幻影五、幻象5、Nesher、Dagger | 未找到同款几何。Dagger 命中为 F-102 Delta Dagger，M5 等短名出现于其他展品的局部变量。 |
| 幻影 4000 | Mirage4000、Mirage 4000、Super Mirage、M4000、M4K、幻影四千、幻象4000 | 未找到同款标识或形状分支。 |
| 幻影 IV | Mirage IV、Mirage IVA、Mirage IVP、Mirage 4、Mirage Four、MIV、M4、幻影四、幻象IV | 未找到同款几何。M4 命中为无关局部名。 |

同家族已存在的外观均保留。mirage3c 在 src/client/heritageCatalog.ts 第 9–10 行、render/heritageArt.ts 第 33–54 行和 formalAirLooks.ts 第 10 行。miragef1c 见 ext/newjets/world22.js 第 5、32 行。m2000 见 render/models_air.ts 第 234、388 行，render/galleryCabinSpecs.ts 第 104 行及 flightRoster.ts 的外观标识。均未复制、覆盖或重新涂装当作新型号。另依委派列出的既交付名单排重，未打开或写入 A、E 工作目录。本记录限定于 v0 和提供的去重信息，未验证另行保存的未合并分支。

## GitHub 外观素材检索 · 2026-12-26

先查 GitHub 仓库和文件，再用公开索引限定 site:github.com 搜索。每款分别查询带引号的英文全名和 "3D model"，紧凑名和 gltf，及 Dassault 加全名、low-poly、3D aircraft asset model、.obj、.glb、license、Creative Commons，另查紧凑名加 aircraft model Blender gltf "license"。索引结果中的游戏变更日志、数据清单与无关条目均不作为可用模型。

| 目标 | 文件检索词 | 结论与创作决定 |
| --- | --- | --- |
| Mirage 5 | mirage5.glb / .obj / .gltf，mirage-5.glb，Mirage_5.glb | 仅发现下述清单引用，未建立作者及许可链，自制。 |
| Mirage 4000 | mirage4000.glb / .obj / .gltf，mirage-4000.glb，Mirage_4000.glb | 无可核验允许使用和修改的独立外观命中，自制。 |
| Mirage IV | mirageiv.glb / .obj / .gltf，mirage-IV.glb，Mirage_IV.glb | 无可核验允许使用和修改的独立外观命中，自制。 |

未采用的线索是 [hgvf/hgvf.github.io 的 art.json 索引](https://github.com/hgvf/hgvf.github.io/blob/cb7babfe22e650971e2cd5a73931c9a9da6f8e12/lets-gooooo/data/generated/art.json)。提交 `cb7babfe22e650971e2cd5a73931c9a9da6f8e12`。仓库账户 hgvf，模型作者未知。仅核对清单和许可信息，没有取回 GLB。该版本根目录 LICENSE、子目录 lets-gooooo/LICENSE、lets-gooooo/models/LICENSE、lets-gooooo/README.md 均未找到，未能确认署名、修改授权、附加条款或原始出处，因此完全排除。检索结果只反映本次可见的资料。

## 实际来源和附加义务

| 项目 | 创作者或维护者 | 授权、来源与义务 |
| --- | --- | --- |
| mirage5 | 本任务 F7 原创生成 | 独立外壳、图形、材质和数字字形。无外部模型 URL、提交、署名或相同方式共享条款。 |
| mirage4000 | 本任务 F7 原创生成 | 独立外壳、图形和材质。无外部模型 URL、提交或附加署名条件。 |
| mirageiv | 本任务 F7 原创生成 | 独立外壳、图形和材质。无外部模型 URL、提交或附加署名条件。 |
| Three.js 0.186.1，含 BufferGeometryUtils、RoomEnvironment | three.js authors，mrdoob/three.js | [固定版本](https://github.com/mrdoob/three.js/blob/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8/package.json) 和 [MIT 许可](https://github.com/mrdoob/three.js/blob/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8/LICENSE)。保留版权声明与许可全文，附 THREE-LICENSE.txt。仅以项目现有依赖引用，不随包分发运行库。 |

已交叉核对 npm gitHead 与 GitHub package.json，固定提交为 `9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8`。运行库包校验为 `sha512-blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA==`。项目名称与型号标签用于区分展品。原创部分交由本项目使用及修改，未代项目另定对外开源许可。未引用外部贴图、字体文件、照片或游戏拆包。
