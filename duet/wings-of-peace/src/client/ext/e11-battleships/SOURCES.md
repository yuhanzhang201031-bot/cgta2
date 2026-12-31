# E11 来源、许可证和筛选记录

检索于 2026-12-26。检索和阅读范围为项目说明、模型署名与许可。不下载候选资产，不从其他游戏提取资源。

## 实际使用

| 项目 | 作者和来源 | 许可及随附义务 | 此次用途 |
|---|---|---|---|
| Wings-of-Peace-Merged-Source.zip v0 | 用户亲自发送的底稿，原项目各作者。私有 ZIP，无公开 URL。固定版本的 SHA-256 见验收表 | 按用户本次委托做私有增量修改，沿用原项目权属、原许可证和署名。未推定可对外发布 | 只使用客户端绘图接口、模型布局中的建筑绘制调用、参考外观和开发展示入口。diff 含必要上下文 |
| Three.js 0.186.1 | [three.js authors](https://github.com/mrdoob/three.js)，底稿依赖，版权 2010–2026 | MIT。原项目已有 licenses/three.txt，分发库副本或实质部分时保留该许可及版权说明。此次未打包该库 | 复用客户端依赖，隔离 WebGL 验收 |
| 十型舰体、舰桥和木纹增量 | 本次 E11 自建。文件为本目录四个 TS 模块，无外部资源 URL | 本次委托生成，未附带外部模型许可或另设发布许可。原项目保留原权属 | 全部新增绘图几何、材质、贴图与外观配色均由本组编写。未嵌入第三方图像、字体文件、音频或模型 |
| 检查脚本及对照 PNG | E11 自建脚本，复用底稿的绘图函数生成对照，无独立外链 | 仅供项目审核。随底稿原有权属使用。Noto 字体仅在本机用于截图，未嵌入字体文件 | 运行时读取经过固定哈希校验的用户原件，包内没有原项目的公共文件副本 |

## GitHub 优先筛选

先用 GitHub 仓库检索 `battleship historical gltf license:cc0-1.0`，无返回。再检索 `battleship blender 3d model` 和 `battleship asset naval models`，分别审阅下列两个候选。以网页检索补充 `site:github.com historical battleship "3d model" iowa yamato blender cc0 asset gltf` 和 `site:github.com bismarck "battleship" glb historical ship 3D model Creative Commons asset`，没有确认更合适的可替换整舰模型。

| 候选与署名 | 许可记录、附加义务 | 未采用原因 |
|---|---|---|
| [animagus32 / ww2-fleet-yamato](https://github.com/animagus32/ww2-fleet-yamato) | [原代码 MIT](https://github.com/animagus32/ww2-fleet-yamato/blob/main/LICENSE)，沿用版权和许可文本。README 明示第三方资产须另查原许可。README blob f764996f9f53bd11350adaf4558498f0ffd09a1e | 代码授权未涵盖全部模型。展览资源只对应大和，且无依据证明替换后优于已有可换装的十型渲染结构 |
| [tanklover / Yamato，说明另署 Forever17th](https://sketchfab.com/3d-models/yamato-d6c3ff1f15344a31b1120f48fd2718c5) | [双来源模型说明](https://github.com/animagus32/ww2-fleet-yamato/blob/main/tools/blender/yamato-reference/README.md) 列 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，需保留作者、来源、许可链接和修改说明 | 仅核对了上游署名记录，未独立确认原始权属、是否涉及其他游戏资产或换装适配程度。未取用 |
| [GuillaumeCote / Battleship Yamato](https://blendswap.com/blend/5770) | 同一说明列 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)，需保留作者、作品名、来源与许可，并标明改动。说明 blob f595d0de57fba61bdd35f68cf63c79fb41f2acaf | 上游拼合模型的部分来源超出本组普通舰体美术范围。未验证完整来源链，未取用 |
| [erwan-design / dead-reckoning](https://github.com/erwan-design/dead-reckoning) | README blob b2a083d7c731d0569d2d20f7dfd63794f07f300c 未查到模型授权。根目录 LICENSE 请求返回 404。附加义务无法确定 | 未确认模型使用和修改权限，未取用 |

检索中的下载器问题页、帆船、科考船和其他游戏就题材或来源不合适，未作为引入候选。以上未采用的作品均未复制、修改、打包或用于渲染。十种原布局均保留。
