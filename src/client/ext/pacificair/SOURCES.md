# 素材来源与许可

本目录为《和平之翼》A8 的飞行外观资产。制作时先在 GitHub 公开仓库中查找可修改的独立模型。没有从其他游戏的安装包、资源包、模组或运行进程中提取网格、贴图或声音。

## 采用的外部来源

| 用途 | 作者与链接 | 许可与留存文件 |
| --- | --- | --- |
| P-51D 外形数据、参数化几何工具 | Kenton Wang / Muster project · [Kenton-GMI/muster-ww2](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4) | [上游 MIT 原文](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/LICENSE) · [随包副本](licenses/Muster-MIT.txt) |
| 模型生成、预览、加载和视角控制 | three.js authors · [mrdoob/three.js r180](https://github.com/mrdoob/three.js/tree/r180) · [GLTFLoader](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/loaders/GLTFLoader.js) · [OrbitControls](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/controls/OrbitControls.js) | [上游 MIT 原文](https://github.com/mrdoob/three.js/blob/r180/LICENSE) · [随包副本](licenses/Three-MIT.txt) |

Muster 的[项目介绍](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/README.md)将其描述为三维模型展示库，说明模型通过 TypeScript 编写，并且没有采用外来网格或图片纹理。P-51D 的[资产定义及来源字段](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/usa/p51d.asset.ts)将作者列为 Muster project。保留版权行 Copyright (c) 2026 Kenton Wang。

取用版本固定在提交 `7d2fa86ebc3b999eaf085831cdcd5dccefea63d4`。采用的[源文件目录](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/usa/p51d)包括 geom.ts、frame.ts、fuselage.ts、planform.ts、tail.ts。选取其中的曲线插值、截面放样、翼型函数和 P-51D 外形参数，移除地面停放场景依赖，转为 [authoring/muster.js](authoring/muster.js)。原项目的翼型注释还列出伊利诺伊大学 UIUC 的 [P-51D 翼根](https://m-selig.ae.illinois.edu/ads/coord/p51droot.dat)及[翼尖](https://m-selig.ae.illinois.edu/ads/coord/p51dtip.dat)数据。本包沿用上游源代码中的数值，未另行下载对应数据文件。

## 逐机记录

A8 新建部分由 OpenAI Codex 为本任务制作。机号、识别带、磨损和国籍标志由 [paint.js](authoring/paint.js) 程序绘制。所有主模型和远景版使用相同的来源链。交付时保留两份 MIT 原文。重新分发时，请将适用的上游版权与许可声明一并提供给接收方。

| 文件名 | 机体来源 | A8 主要改动或新建内容 |
| --- | --- | --- |
| p51d.glb | Kenton Wang / Muster，MIT | 沿用机身截面、主翼翼型与平面形、尾翼站位、腹部散热器曲线。改为平飞收轮，重采样曲面，重做座舱外壳、螺旋桨、进气口和贴图，导出两档网格 |
| f4u1d.glb | A8 新建外形，复用上述 MIT 几何工具 | 倒鸥翼、内翼进气口、后移座舱与三叶桨 |
| f6f5.glb | 同上 | 大直径星形发动机罩、宽翼根、直立尾翼 |
| tbm3.glb | 同上 | 深机腹、多人座舱、背部球形炮塔 |
| a6m5.glb | 同上 | 收窄翼尖、分格舱盖、黑色整流罩 |
| d4y2.glb | 同上 | 液冷长机鼻、下颌进气口、串列舱盖 |
| b6n2.glb | 同上 | 四叶桨、长舱盖和大展弦比机翼 |
| g4m2.glb | 同上 | 双发短舱、独立双桨、玻璃机鼻和背部炮塔 |

两份 MIT 授权适用于各自的上游内容。本交付没有替项目所有者为新增部分指定对外发布许可，也没有向外上传文件。

## 检索范围与排除记录

使用 GitHub 仓库搜索及公开源文件核查，检索词包括 [ww2 aircraft 3d](https://github.com/search?q=ww2+aircraft+3d&type=repositories)、[wwii aircraft models](https://github.com/search?q=wwii+aircraft+models&type=repositories)、[F4U Corsair](https://github.com/search?q=F4U+Corsair&type=repositories)、[F6F Hellcat](https://github.com/search?q=F6F+Hellcat&type=repositories)、[TBM Avenger 3D](https://github.com/search?q=TBM+Avenger+3D&type=repositories)、[A6M Zero](https://github.com/search?q=A6M+Zero&type=repositories)、[D4Y Suisei](https://github.com/search?q=D4Y+Suisei&type=repositories)、[B6N Tenzan](https://github.com/search?q=B6N+Tenzan&type=repositories) 和 [G4M Betty](https://github.com/search?q=G4M+Betty&type=repositories)。部分补充搜索触发 GitHub 的访问频率限制。除 P-51D 外，在查到的结果中没有确认其他七型同时满足模型许可、独立来源和机型要求。

- [Sig-Nal/F4U](https://github.com/Sig-Nal/F4U) 与 [FGMEMBERS/F6F-Hellcat](https://github.com/FGMEMBERS/F6F-Hellcat) 属于飞行模拟器相关候选。仓库标示 GPL-2.0。按本任务的来源限制，没有取用这些模型。
- [animagus32/ww2-fleet-midway](https://github.com/animagus32/ww2-fleet-midway) 的[许可范围](https://github.com/animagus32/ww2-fleet-midway/blob/fa4198185d132616682f507b69049204a3bba812/LICENSE)单列第三方素材，项目还包含游戏玩法。没有将其代码许可套用到舰载机文件。
- [romeo1397/pacific-flight-lab](https://github.com/romeo1397/pacific-flight-lab) 是空战游戏。没有提取或复用其中素材。

以上排除记录只用于说明选材过程，所列候选文件均未打入 ZIP。
