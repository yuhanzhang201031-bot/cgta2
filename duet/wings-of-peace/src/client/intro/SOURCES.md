# 和平之翼 A5 · 素材与授权记录

**Made with Claude and OpenAI tools**

采用的外部美术素材均能追溯到公开的 GitHub 项目。下列记录按照上游仓库的创作声明和许可文件整理。实际使用的许可证文本保存在 [licenses](./licenses/) 中。独立预览的 HTML 末尾也嵌入了本清单和这些文本。

## 飞机模型

- 作品为 Zuujis 飞机包的 [F16.glb](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/89c8edd14966e587d7dc1fbec628eabcf2a43092/models/f16/F16.glb)，固定版本为 `89c8edd14966e587d7dc1fbec628eabcf2a43092`。
- 上游作者署名为 **Created by Codex for Zuujis**，见 [CREDITS.md](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/89c8edd14966e587d7dc1fbec628eabcf2a43092/CREDITS.md)。原 GLB 标注生成器为 `Zuujis build_planes.py`。来自公开创作素材包，没有从游戏程序中提取模型。
- [仓库说明](https://github.com/zuujis-cc0/free-game-assets-aircraft/tree/89c8edd14966e587d7dc1fbec628eabcf2a43092)及 [CC0 1.0 文件](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/89c8edd14966e587d7dc1fbec628eabcf2a43092/LICENSE)明确涵盖模型。Zuujis 将其持有的相关权利按 CC0 处理，可用于商用、修改和再分发。
- 本项目删除了起落架几何体，按夹角平滑法线，合并索引，并量化顶点数据。`assets/a5.bin` 为 1,612 顶点、2,000 三角形、28,128 字节，三机共用几何体。深蓝橙白涂装、舱盖反射、尾翼字样与凝结尾迹由着色器及 Three.js 绘制。
- 原 GLB 的 SHA-256 为 `3f0d7f6bbb664ddf3361bf3e4d06e199789c0226540fd97b966a7448d8431f0d`。原文件不随包重复提供。

## 云海

- 作品为 **aiboom AI Studio** 的 [Sunbeam Cloud Sea Sunset](https://github.com/tenlyra-ai/aiboom-anime-skyboxes-2k-cc0/blob/33b6766ee166b82915a9e72f3bf105bdd0657e17/docs/assets/webp/01_Golden_Hour_Cumulus/sunbeam_cloud_sea_sunset.webp)。发布账号为 tenlyra-ai。上游 [manifest.json](https://github.com/tenlyra-ai/aiboom-anime-skyboxes-2k-cc0/blob/33b6766ee166b82915a9e72f3bf105bdd0657e17/manifest.json) 中编号 04，标为 AI 生成的 2048 × 1024 天空图。
- [仓库许可](https://github.com/tenlyra-ai/aiboom-anime-skyboxes-2k-cc0/blob/33b6766ee166b82915a9e72f3bf105bdd0657e17/LICENSE)为 CC0 1.0，可用于游戏、修改和再分发。包内同时保留其原声明及 [CC0 全文](./licenses/CC0-1.0.txt)。
- `assets/cloud-sea.webp` 保留 WebP 原文件。运行时调整取景、地平线倾角、云层偏移与色调，同一张贴图也提供座舱反射。文件 SHA-256 为 `a7e0b80d635b486b486db08626fc3380f8076f42414d194dd9394df93f2d2421`。

## 字体与程序

| 用途 | 作者和来源 | 许可证及处理 |
| --- | --- | --- |
| 中文主标题 | atelierAnchor，[得意黑 Smiley Sans](https://github.com/atelier-anchor/smiley-sans)。字形取自 [Fontsource 6.0.0 的简中 WOFF2](https://www.npmjs.com/package/@fontsource/smiley-sans/v/6.0.0) | [SIL OFL 1.1](https://github.com/atelier-anchor/smiley-sans/blob/main/LICENSE)。仅将“和平之翼”四字转为 SVG 标题图形并调整间距、字重和倾角。未分发修改后的字体文件。 |
| 英文、数字与仪表 | The Barlow Project Authors，设计者 Jeremy Tribby。[字体项目](https://github.com/jpt/barlow)及 Google Fonts 的 [SemiBold](https://github.com/google/fonts/blob/main/ofl/barlowcondensed/BarlowCondensed-SemiBold.ttf) 和 [Bold Italic](https://github.com/google/fonts/blob/main/ofl/barlowcondensed/BarlowCondensed-BoldItalic.ttf) | [SIL OFL 1.1](https://github.com/google/fonts/blob/main/ofl/barlowcondensed/OFL.txt)。两份 TTF 保持原样，随附版权与许可文本。 |
| 实时渲染 | three.js authors，[Three.js r180](https://github.com/mrdoob/three.js/tree/r180)，使用 [three 0.180.0](https://www.npmjs.com/package/three/v/0.180.0) | [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE)。离线预览内含打包后的运行库，保留声明。主模块由宿主提供 three。 |

界面中文和机尾文字调用设备已有字体，未复制系统字体文件。其余界面图标、镜头控制、流程代码与着色器为本次编写。四种静态备用图及交付截图由本模块在浏览器中渲染。可选的构建工具使用 [evanw / esbuild](https://github.com/evanw/esbuild/blob/v0.25.11/LICENSE.md)（MIT），不随包分发该工具本体。

## 视频和发布范围

本版使用实时三维镜头，没有引用、下载、嵌入或分发任何视频，也没有音轨、游戏拆包资产或厂商徽标。未提供需审核的视频候选。日后增加视频时，需另行核对画面、配乐、表演、剪辑改编和游戏内分发的授权。现有授权清单只涵盖上列素材，不能作为其他视频的授权依据。

再次分发时应保留 Three.js 的 MIT 声明以及随字体提供的 OFL 和版权文件。项目署名与上游素材署名分别保留。

