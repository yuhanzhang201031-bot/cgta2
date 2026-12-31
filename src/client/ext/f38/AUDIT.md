# F38 · v0 美术查重

## 基准

只读使用指定的 `Wings-of-Peace-Merged-Source.zip` v0。任务给定的 Library ID 为 `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`，file ID 为 `file_00000000a7c09211ba12b1843fbc60a1`。复用工作区已有的同名 v0 存档，按字节数和整包摘要核定内容，未依赖文件名判断版本。

| 项目 | 实测 |
|---|---|
| 文件字节数 | 21,972,211 |
| SHA-256 | `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990` |
| 文件与目录 | 974 个文件、44 个目录 |
| 本组目录 | v0 内无 `src/client/ext/f38/` |

扫描归档路径，按关键词筛选特效图像、图集、几何和美术登记名称。仅在内存读取相关外观名称、注释和图集画法。没有解压整站、导入基线模块或执行其中的程序。没有用 A、E 组或其他候选的代码作为输入。

## 对照与取舍

| 范围 | 已有的标识或形状 | F38 处理 |
|---|---|---|
| `src/client/render/textures.ts`，约 511–542 行 | `particleAtlas` / `particles` 的柔光、烟团、火花及舌形光纹 | 认定为已有通用图元，未重做、替换或分发原图集 |
| `src/client/render/fx.ts` 的视觉命名与几何条目 | `ParticlePool`、`flash`、`smokePuff`、`spark`、`debris` 等，包含点、实例条带、环、平面等 | 通用效果与需求有交集。未添加第二个粒子池或替换既有几何 |
| `src/client/render/glow.ts` | `GlowSpec`、`glowPoints`、`halo` 等点状光晕 | 保留原有光点表现 |
| `render/register.ts`、`render/plume.ts`、`src/client/ext/README.md` 与资源路径 | 特效别名与外接美术分类 | 未见同一标识或完整的折面薄片与弧形光粒组合 |
| 归档几何文件路径 | 未检出独立 GLB、glTF、OBJ 或 FBX 文件 | 结合程序化外观名和几何类型核查，未以缺少外部模型文件作为唯一判断 |

检索词覆盖 `flash / flare / bloom / glow / smoke / puff / dust / spark / ember / debris / fragment / shard / foil / mica / f38` 及爆闪、烟雾、粒子、碎片等。复核的是相关美术名录和外观描述，不声称逐帧核查过游戏内的所有视觉组合。

**结论**　保留 v0 全部相关资源。唯一新作 `f38.mica-bloom`（云母流光 / Mica Bloom）把手绘异形折面、弧线收笔、烟雾和柔化镜光合成一个可独立取样的装饰片段。F38 不涉及载具型号，未重做任何既有历史外观、舰车、A/E 候选或同轮廓换色版本。

## 只读依据摘要

| 美术条目 | SHA-256 |
|---|---|
| `render/fx.ts` | `ee42d6b10fbc9b705fb6c86db9bbfff3641b49da0d56db5a5460f8443e9c73c9` |
| `render/glow.ts` | `489eebf39496021089ad34d4047dc2a6b1a5741214dfbb769c2ec8c46004940b` |
| `render/textures.ts` | `af758a7a9f64c71a22e167fc085f24440dda9dc15db28b1a8ff0904ce1523da7` |
| `render/register.ts` | `c0dcbd26b49e0a1cf25b437638607783c3c6be00ee93d1fd8674b919dc4f2fff` |
| `render/plume.ts` | `48a2d9c47998c71af58947948c5bef239e2f89cb9519918eb72c081be85fee99` |
| `ext/README.md` | `c9a19f5ac5a53d1e2a47ea72d8986f64b2996d555ec267dca73dec9751af7de9` |
