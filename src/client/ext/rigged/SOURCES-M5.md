# M5 美术来源与署名

## 本次采用

四架近景、远景及内嵌涂装均取自用户提供的 Wings-of-Peace-V175M9-Web-Source.zip 中 wings-of-peace/src/client/ext/ww2air/models/。对应来源记录在同目录上一级 CREDITS.md，其逐机表对 spitfire、hurricane、defiant、blenheim 均标明 MIT。各输入文件的 SHA-256 见各自 parts.json 中的 A1_source_sha256。项目 A1 适配者在源包中以 Wings of Peace • A1 署名。

- 上游作者为 Kenton Wang（Kenton-GMI），[Muster – WWII Model Archive](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4)，提交 `7d2fa86ebc3b999eaf085831cdcd5dccefea63d4`。
- [README 中的原创模型声明](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/README.md) 和 [MIT 许可证](https://github.com/Kenton-GMI/muster-ww2/blob/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4/LICENSE) 已查询。仓库将项目说明为独立的三维展览档案。包内 licenses/Muster-MIT.txt 为 A1 随附许可全文，保留 Copyright (c) 2026 Kenton Wang。
- 本次沿用项目已有的 A1 美术衍生物。A1 将喷火外形改为 Mk Ia，以相同的视觉建模方法另制飓风、无畏及布伦海姆并绘制涂装。M5 将机翼及尾翼后缘裁成独立节点，改材质和座舱外罩，增加独立主轮、轮盖、尾轮等外观件，保留原始内嵌纹理字节。新增改编沿用 MIT 条款。再分发时请保留署名、许可全文及本改动说明。
- 推荐署名为 Aircraft geometry adapted from Muster © 2026 Kenton Wang (MIT), Wings of Peace A1 / M5 visual adaptations (MIT).

## GitHub 检索

实际按下表查询 GitHub 仓库名称、说明和 README。结果按当次返回顺序截取，每组最多 8 条，仅列便于回查的主命中。部分关键词也会得到无关结果。

| 查询 | 前三项 |
|---|---|
| `"Supermarine Spitfire" 3d in:readme` | nag-fdestech/flak-defence、droid-101/Warbird、punksterlabs/math-heroes |
| `"Hawker Hurricane" 3d in:readme` | krzysk1/p11c、adpro/openttd-military-grf、Niel-726/Plane-Browser-game |
| `"Boulton Paul Defiant" model in:readme` | robertorenz/wingsthroughtime |
| `"Bristol Blenheim" model in:readme` | Tigraness/Modified-World-War-II-in-the-Pacific-for-BtS-、Gedemon/RED-WWII-Edition、robertorenz/wingsthroughtime |
| `spitfire landing gear gltf in:readme` | robertorenz/bluemax3、Wynplusplus/openthunder、DavidSAkbulut/skyroam |
| `hurricane aileron blender aircraft in:readme` | NUTELLA-DAD/Ooda-dogfight、josephmoyer/Hangman、0senno/sudo |
| `defiant RAF canopy glb in:readme` | robertorenz/wingsthroughtime |
| `blenheim wing flaps 3d in:readme` | MichaelStiefler/IL-2-1946-Ultrapack-3.4-Patch-2-Hotfix、xanderjt23-prog/Skyward-Aces、robertorenz/wingsthroughtime |
| `muster-ww2` | Kenton-GMI/muster-ww2、codezonegamessoftware-star/muster-ww2、aisukora0712u/muster-ww2 |
| `wwii aircraft 3d models license:mit` | Kenton-GMI/muster-ww2、codezonegamessoftware-star/muster-ww2 |

Muster 分支查询及续页仅见 main。使用 Spitfire 检索提交，检查了添加该机的[早期提交](https://github.com/Kenton-GMI/muster-ww2/blob/1b15f66f3063d05709fc814703746d9aa576e3da/src/assets/uk/spitfire-ix/frame.ts) `1b15f66f3063d05709fc814703746d9aa576e3da` 的目录文件头。另一次按时间排序查询遇 GitHub 限流，未做全历史穷举。Wings Through Time 的 [README](https://github.com/robertorenz/wingsthroughtime) 明确为游戏，排除。其余命中中没有找到同时具备独立美术来源、明确适用许可并与 A1 四机节点匹配的现成零件。新作件均由 M5 本地绘制几何。未引入其他游戏的资产。

## 仅用于外形比对的照片链接

- 喷火 · Museum Crush  [外形参考](https://museumcrush.org/the-royal-air-force-museums-battle-of-britain-veteran-spitfire/)
- 飓风 · Demobbed  [外形参考](https://www.demobbed.org.uk/aircraft.php?type=967)
- 无畏 · Wikimedia Commons，N1671  [外形参考](https://commons.wikimedia.org/wiki/File%3ABoulton_Paul_Defiant_I_%E2%80%98N1671%E2%80%99_%2816927125759%29.jpg)
- 布伦海姆 · Aircraft Nut，修复机照片  [外形参考](https://aircraftnut.blogspot.com/2014/06/restored-bristol-blenheim.html)

照片只用于辨认轮廓、舱盖与轮子外观。包内图片全部由项目 GLB 离线渲染。
