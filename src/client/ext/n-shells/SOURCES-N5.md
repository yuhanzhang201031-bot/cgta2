# N5 · 来源与许可记录

## 本包采用的素材

- 外壳、分片、收边、压痕、铆点、顶点色与内嵌金属纹理均由 Codex 为《和平之翼》N5 原创，生成源文件为 make_n5.py。造型和配色按游戏画面设计，与实物工程规格无关。未并入第三方模型、图片、贴图或代码，因而没有随模型再分发的第三方许可证或 GPL 附包。
- 装配依据为项目提供的《机型清单》及 V175M9 的美术场景。模型包仅含外观零件与独立生成源文件、说明和校验记录。对照图中的机体和中心画面来自用户提供的游戏。现有资产的权利归原权利人。
- 共用目录提供的 MIT 素材包目录列的是 F110 和 Aether，未采用。Three.js、Chrome、Playwright、esbuild 及 Khronos glTF Validator 仅用于本地制作或检验，未打入交付包。

## GitHub 检索

使用 GitHub 仓库搜索和文件搜索，并复核候选项目的分支、历史提交与许可信息。各组实际用词如下。

| 分组 | 检索词 |
|---|---|
| 机型与部件 | mig-29 nozzle 3d model ｜ mig-31 exhaust gltf ｜ mig-25 nozzle blender |
| 外形与别名 | fulcrum exhaust 3d asset ｜ foxhound jet tail mesh ｜ foxbat exhaust model |
| 通用美术 | jet nozzle game asset ｜ aircraft exhaust low poly |
| 整机模型 | MiG-29 3d model ｜ MiG-31 model ｜ mig25 aircraft ｜ mig29 flightgear |
| 扩展名称 | mig29 ｜ mig-29 ｜ mig-31 ｜ mig-25 |
| 美术模型名称 | RD-33 blender model ｜ D-30F6 3D art ｜ R-15B-300 3d mesh |
| 文件名 | mig29.glb ｜ mig31.glb ｜ mig25.glb ｜ nozzle.glb ｜ jet-nozzle.obj ｜ mig29.gltf ｜ mig-25.obj ｜ mig-31.blend |

前 12 组条件较窄，仓库搜索返回空列表。放宽检索词后命中整机仓库。文件搜索也命中项目资源表、其他游戏的导入说明、无关道具和库索引。没有查到许可明确且可以直接使用的独立同型外壳。不拆分其他游戏资产，以下项目仅核对元数据或许可，未采纳模型。

### 检查过的候选记录

- MiG-29 9-12，外观作者 Enrique Laso Leon，项目贡献者 Sergey Salov。master 分支的 LICENSE 为 GPL v3。检查了从初始提交到项目后期的提交记录。是整机项目。  
  https://github.com/Mercenary-Mercury/MiG-29_9-12/commit/164c692e730dea0bef0239fefb0bfd3e5cb20b0f  
  https://github.com/Mercenary-Mercury/MiG-29_9-12/blob/d4a299bf88412f579b2067874989a8088b2f6d66/LICENSE  
  https://github.com/assapir/iaf-reborn/blob/54a54a5f81faa2ad8b915136a7d29ff17e34aae4/shared/extra/models/mig29/SOURCES.md
- MiG-31 Foxhound，Charles Ingels。master 初次上传与后续许可证澄清提交分别列于下方。提交说明标为 GPL v2 或更新版。是整机项目。  
  https://github.com/FGMEMBERS/mig31-foxhound/commit/0d4d04eaea529b59b76dae2acab11cf847e906aa  
  https://github.com/FGMEMBERS/mig31-foxhound/commit/023579f5d0318b6216df7922b6e39e8982727ecc
- MiG-25PD，作者栏列有 Petar Jedvaj、Domokos Jüttner、Daniel Overbeck、Nikolai V. Chr.。对照旧分支后发现 LICENSE 文本不一致。develop 为 GPL v2，HDR 与 master 为 GPL v3。下列提交包含许可更新。是整机项目。  
  https://github.com/xcvb85/MiG-25/blob/4bebf3905ae2ac6e58513e2bab36ea5514b15fd0/MiG-25PD-set.xml  
  https://github.com/xcvb85/MiG-25/blob/4bebf3905ae2ac6e58513e2bab36ea5514b15fd0/LICENSE  
  https://github.com/xcvb85/MiG-25/blob/develop/LICENSE  
  https://github.com/xcvb85/MiG-25/blob/HDR/LICENSE
- FGMEMBERS/MiG-29，检查 master、fgaddon 分支列表及历史提交。未确认单独外壳和对应授权。另有 Som3Won 与 Cola-Kerman 名下项目，只检索到单次提交，无法据此确认独立素材的作者和使用许可。  
  https://github.com/FGMEMBERS/MiG-29/commit/5ec19dacb7023a90a287824847272306857b86fd  
  https://github.com/FGMEMBERS/MiG-29/commit/646e9f9d6b958773e69cbde74602642c91fcfcaf  
  https://github.com/Som3Won/mig25/commit/4928e0de41d0101db43e5211125657127a7a0f64  
  https://github.com/Cola-Kerman/MiG-31B-Foxhound/commit/532b5c7c81885e9a61fc8d0c5365aaf48fd42f34

