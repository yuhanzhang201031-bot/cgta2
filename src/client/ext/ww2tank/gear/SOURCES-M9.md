# M9 美术来源与许可

## 直接使用的美术

和平之翼 V175M9 完整 Source.zip 中，A2 制作的四件苏军车辆美术。清单和原始许可在包内 `wings-of-peace/src/client/ext/ww2tank/` 的 `SOURCES.md` 与 `LICENSE-Muster.txt`。M9 只使用这份获授权的项目底稿和新增的装饰美术。单件 SHA-256、原文件路径与各级别对应关系见 parts.json。未把整车、游戏界面、宿主代码或第三方游戏资源装入交付包。

- 美术项目为 [Muster — WWII Model Archive](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4)，Muster project，Copyright (c) 2026 Kenton Wang，提交 `7d2fa86ebc3b999eaf085831cdcd5dccefea63d4`。
- 固定版本的 [README](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/README.md)、[许可全文](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/LICENSE) 和 [来源记录](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/docs/PROVENANCE.md) 已核对。MIT 允许商用、修改和再分发，需随附版权与许可声明。请随 M9 文件保留 LICENSE-Muster.txt。
- T-34/76 沿用 A2 由 [Muster 的 T-34-85 美术](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/src/assets/soviet/t-34-85) 改绘的外观轮廓，A2 已重制轮带。KV-1、T-70、Churchill IV 在 A2 里沿用少量同源车身装饰，轮带为 A2 补建。Churchill IV 按项目阵营归入苏军，原型为英制租借车辆。
- 近景保留 A2 轮面轮廓及局部原色，分离每只轮子，增加边沿、圆帽、磨损和积灰。履带沿 A2 渲染网格外形新绘了分块、棱边与明暗。远景重新简化了圆轮与带面，近远共用同一套节点名与循环。装饰纹理、烟熏色贴图和形态变化均由 M9 生成。时间、色彩与磨损是视觉设计，未作实物测绘或车组考证。A2 已有车体细节和年代局限仍然存在。

## GitHub 检索与排除

使用 GitHub 仓库搜索逐项检索，关键词、链接和返回的仓库样本见 github-search.json。搜索结果是本次取样，不能据此判断 GitHub 上所有模型的授权状态。

- Muster 分支检索返回 main。回看了 [较早的版本](https://github.com/Kenton-GMI/muster-ww2/tree/1b15f66f3063d05709fc814703746d9aa576e3da) 及 [引入 MIT 的提交](https://github.com/Kenton-GMI/muster-ww2/commit/54898ef5fd2df34d0a0649dbd800cb5413ddef4b)。该美术档案记录了 T-34-85，未找到适配四辆现有 A2 网格的独立轮带循环。采用 A2 追溯的正式版本作为来源依据。
- [KV-1 Blender 仓库](https://github.com/taevdaniar287-creator/Created-model-KV1-in-blender) 的分支与历史检索为空，读取许可和 README 均返回空仓库。未使用。
- [miksrv/tanks-web-arena 旧分支](https://github.com/miksrv/tanks-web-arena/tree/release/0.1.0) 的 README 和 [许可](https://github.com/miksrv/tanks-web-arena/blob/release/0.1.0/LICENSE) 显示为另一款游戏，Misha Topchilo，MIT。仅核对分支、说明及 [提交记录](https://github.com/miksrv/tanks-web-arena/commit/586c141525502b6a01f4db130f178bc42b26aa35)，未提取或采用其美术。
- 其他结果含无关模型、同档案复刻、模拟项目和游戏仓库。未发现可直接使用且明确适配四车的独立美术套件，因此保留 A2 网格作为轮面来源并原创其余视觉部件。没有引入 GPL 素材。

