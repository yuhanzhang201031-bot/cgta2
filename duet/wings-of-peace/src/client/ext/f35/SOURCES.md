# F35 · 素材来源与许可

## 查找与取舍

在确定自制部分前，先检索 GitHub 仓库名和描述。

- `"island airport" low poly`
- `"airport" "island" gltf`
- `"airstrip" "island" model`
- `low-poly airport assets`
- `"airport" "CC0" models`

上述五条请求在本次 GitHub 检索中都返回空列表。另以 `site:github.com fictional islands airstrip low poly 3d glb model creative commons`、`site:github.com island airport low poly 3d assets CC0 gltf fictional airport model` 等检索公开网页。未确认同时具备清晰可修改许可、虚构场景、所需岛形及航空景观的整套模型。未采用现实机场复刻或来自商业游戏的拆包。以 `site:github.com kenney nature kit palm tree glb CC0 asset pack github` 找到可独立复用的树石模型，并通过 GitHub 固定提交读取模型和许可说明。

## 采用的第三方模型

四项原作者均为 Kenney，来自 [Nature Kit 的作者许可页](https://kenney.nl/assets/nature-kit)。[GitHub 分发仓库的固定版说明](https://github.com/syuhei176/ai-game-assets/blob/ebfd758dea8db5793c765cc72564efadb36a4ed0/README.md) 将四项明确列为 Kenney 环境素材。使用 [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) 许可，允许修改与再分发，无强制署名或同许可发布义务。下列链接均锁定原版本。这里主动保留作者和溯源信息。

### [tree_palm.glb](https://github.com/syuhei176/ai-game-assets/blob/ebfd758dea8db5793c765cc72564efadb36a4ed0/models/environment/tree_palm.glb)

- 用途与改动为珠弧环礁棕榈。保留弯曲树干和冠叶，去掉一对极薄反向叶面。
- Kenney · CC0 1.0 · 无强制署名或附加分发条件。
- GitHub 提交为 `ebfd758dea8db5793c765cc72564efadb36a4ed0`。
- Git blob 为 `f9bcf4d90cfde7ef2863258442545e983740b2e4`。
- 原文件 SHA-256 为 `27bbb23d26ed788d84de6df2f7fab0acc3fe0ff16c7d08cdcfa1fffcb11de324`。

### [tree_pine.glb](https://github.com/syuhei176/ai-game-assets/blob/ebfd758dea8db5793c765cc72564efadb36a4ed0/models/environment/tree_pine.glb)

- 用途与改动为霁柱岬松树。压暗针叶，按高度着色。
- Kenney · CC0 1.0 · 无强制署名或附加分发条件。
- GitHub 提交为 `ebfd758dea8db5793c765cc72564efadb36a4ed0`。
- Git blob 为 `f1217a9ee5b1d8f2027d39fe6bd151d20be5ab84`。
- 原文件 SHA-256 为 `60d8f352fa3659ed275e06cbddfecf8f92c8effe2977c2f2d7b29b6c9b582e46`。

### [tree_oak.glb](https://github.com/syuhei176/ai-game-assets/blob/ebfd758dea8db5793c765cc72564efadb36a4ed0/models/environment/tree_oak.glb)

- 用途与改动为赤瓷台阔叶树。去掉树干底部两个共线三角形。
- Kenney · CC0 1.0 · 无强制署名或附加分发条件。
- GitHub 提交为 `ebfd758dea8db5793c765cc72564efadb36a4ed0`。
- Git blob 为 `b136723ada4b5574b71f727120ab21fa579bf2fb`。
- 原文件 SHA-256 为 `d7fd8773674928c50c11b66d12c636d49bdcc15a8b1c7fbb98e6f63a3439a3f3`。

### [rock_large.glb](https://github.com/syuhei176/ai-game-assets/blob/ebfd758dea8db5793c765cc72564efadb36a4ed0/models/environment/rock_large.glb)

- 用途与改动为三岛滩石。更换石面与顶面颜色，旋转和缩放。
- Kenney · CC0 1.0 · 无强制署名或附加分发条件。
- GitHub 提交为 `ebfd758dea8db5793c765cc72564efadb36a4ed0`。
- Git blob 为 `40e1365a43b706bd78c2658b48b189c9a35f8923`。
- 原文件 SHA-256 为 `6dd15390fd96501dcd1454765a17ba61dbbd8d47705dfe5149c8dd92b353ce25`。

四项均从二进制 glTF 中只读取位置、索引与材质分组，核对 Git blob 摘要，去除重复坐标，归一到单位高度并保留五位小数。派生数组写入 `nature.mjs`，法线、材质与各岛着色在模型创建时生成。没有打包原仓库、纹理集或第三方脚本。远景树冠与树干用自绘简化几何替代。

## 自制内容与框架

三个岛的边界、高程、浅水浪沫、差异化建筑、跑道布景、石柱、岩桥、绿篱、材质着色、预览及校验代码均为本组新作。CC0 声明仅针对以上四个第三方模型。没有改变原项目或其他作者的授权。

项目锁文件指定 [Three.js 0.186.1](https://www.npmjs.com/package/three/v/0.186.1)，MIT。预览服务只读取已安装依赖的浏览器模块。两个交付包均未内嵌该库。如后续分发库本身或实质部分，须保留其版权与 MIT 许可通知。原项目中另有 `licenses/three.txt`。
