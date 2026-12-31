# F38 · 美术授权与来源

## 使用的第三方美术

四个文件均出自 [Kenney Particle Pack 1.1](https://kenney.nl/assets/particle-pack)。原作者 Kenney Vleugels，GitHub 打包者 Calinou。仅采用其发布的通用粒子原图，未取用插件、游戏资源拆包、示例场景或其他项目的逻辑。

- [GitHub 固定提交](https://github.com/Calinou/kenney-particle-pack/commit/ab7086639ee73be31abd87feb21bf1402d4e8144) `ab7086639ee73be31abd87feb21bf1402d4e8144`
- [仓库说明](https://github.com/Calinou/kenney-particle-pack/blob/ab7086639ee73be31abd87feb21bf1402d4e8144/README.md) 和 [上游许可原文](https://github.com/Calinou/kenney-particle-pack/blob/ab7086639ee73be31abd87feb21bf1402d4e8144/LICENSE.txt) 说明作者与授权。随包保留 [textures/LICENSE.txt](textures/LICENSE.txt) 及其滤镜模板贡献者名单。
- [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) 允许复制、修改和再发布，包括商业使用。四张贴图均无强制署名、同许可发布或公开项目源码的附加义务。这里主动保留署名。CC0 不转让商标、肖像等其他权利，不能据此声称原作者背书。
- 每张 PNG 均为 512 × 512，磁盘字节与固定提交一致。运行时离屏着色和缩放，不覆盖原图。下表链接逐张固定到同一提交。

| 原图 | 作者 | 许可 | 附加义务 | 使用位置 | 字节 |
|---|---|---|---|---|---:|
| [smoke_01.png](https://github.com/Calinou/kenney-particle-pack/blob/ab7086639ee73be31abd87feb21bf1402d4e8144/addons/kenney_particle_pack/smoke_01.png) | Kenney Vleugels | CC0 1.0 | 无强制署名 | 后层细烟和暖边 | 91637 |
| [smoke_07.png](https://github.com/Calinou/kenney-particle-pack/blob/ab7086639ee73be31abd87feb21bf1402d4e8144/addons/kenney_particle_pack/smoke_07.png) | Kenney Vleugels | CC0 1.0 | 无强制署名 | 成团烟雾的明暗层 | 74367 |
| [flare_01.png](https://github.com/Calinou/kenney-particle-pack/blob/ab7086639ee73be31abd87feb21bf1402d4e8144/addons/kenney_particle_pack/flare_01.png) | Kenney Vleugels | CC0 1.0 | 无强制署名 | 初闪与横向镜光 | 39143 |
| [light_01.png](https://github.com/Calinou/kenney-particle-pack/blob/ab7086639ee73be31abd87feb21bf1402d4e8144/addons/kenney_particle_pack/light_01.png) | Kenney Vleugels | CC0 1.0 | 无强制署名 | 近景的光晕及两个微弱镜影 | 86592 |

## 原图校验

- `smoke_01.png`  
  Git blob `b9024235f2cc35e9205219324c7b7ae18277c4c8`  
  SHA-256 `89df665bb2e9a021edad2a9077d2651c44e6c6cd28f3fd38f800c41a5febd2a2`
- `smoke_07.png`  
  Git blob `3f6f6af1965b65e30155f9dc6046bd6573687342`  
  SHA-256 `b18497db9e6acfa194bace6d417e7e2d480df3b54d6d5c9b3e07fabc6398345a`
- `flare_01.png`  
  Git blob `bd25bd874e47467e95d6623aa0364be1c619617a`  
  SHA-256 `7ec33b6648f555b958eee8b3c799d44e76ff0e7516a06525d37911e208373d5b`
- `light_01.png`  
  Git blob `0192157986a9c7d2406a53d1b56e3b055fde84de`  
  SHA-256 `e15db5a8ccea012f4df82689f1a829bdaac04fd8a3066a723f157e0b01ffbf0a`

## 检索和自制范围

GitHub 仓库检索按以下关键词进行，结果仅反映本次可见范围。

- `CC0 smoke particle textures`、`glitter crystal shards gltf CC0` 未返回可选仓库。
- `Kenney particle pack` 返回 Calinou/kenney-particle-pack 等。核对 README、LICENSE 和图像外观后，采用上表四张。其余候选和未选用的图像均未随包分发。
- `CC0 glass shard mesh`、`CC0 crystal gltf`、`CC0 low poly shards` 未返回可用仓库。已选粒子包提供平面图像，不能直接提供随朝向改变明暗的折面。因而自制四种不规则薄片轮廓，在局部坐标中转动面片并按朝向绘制色阶、折线和反光。

F38 的薄片、光粒曲线、分层时序、布景、预览和验收代码为本次新作，未引入外部网格、字体或音频。以上 CC0 声明仅适用于对应第三方素材。
