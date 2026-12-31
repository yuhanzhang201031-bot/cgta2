# Antonov An-2 · F17 修改说明

**GPL-2.0-or-later**。本目录的安-2 网格与改绘按 GNU GPL 第 2 版或后续版本提供。保留 [原版权告知](copyright) 和 [许可全文](COPYING)。不提供担保。

- 原外观作者 A. Yemelianov（DUST）。FlightGear 移植 © 2010 Yurik V. Nikiforoff。作者见[项目署名](https://github.com/FGMEMBERS/an2/blob/f82fcc3082d79268d0dd5979ded473f8a78f260b/readme.txt)和[版权文件](https://github.com/FGMEMBERS/an2/blob/f82fcc3082d79268d0dd5979ded473f8a78f260b/copyright)。
- 来源是公开的 FlightGear 美术源文件 [FGMEMBERS/an2 · Model/an2.ac](https://github.com/FGMEMBERS/an2/blob/f82fcc3082d79268d0dd5979ded473f8a78f260b/Model/an2.ac)，提交 `f82fcc3082d79268d0dd5979ded473f8a78f260b`，Git blob `a25f1ebe0ee7a0bfe784865b96913a066b8ac457`，原文件 4,634,809 字节。许可另见 [GPL 原文](https://github.com/FGMEMBERS/an2/blob/f82fcc3082d79268d0dd5979ded473f8a78f260b/GPL) 及 [FlightGear 项目条目](https://wiki.flightgear.org/An2)。本包没有从安装包提取内容。
- 2026-12-26 由 F17 制作组（ChatGPT / Codex）修改。筛取 89 个外观对象，保留可编辑顶点与多边形，变换坐标，量化，移除材质贴图引用、座椅、面板、碰撞体等。未引入系统脚本、音频、动态组件或独立座舱。静态网格重新分色，切分色带，增补不透明窗、简化轮廓与远景。
- 可直接修改的模型源为 `exterior.mjs`（逐部件名称、顶点与面索引）和 `paint.mjs`。从固定提交的原 AC3D 文件再生成时，可在本目录运行 `node extract.mjs /path/to/an2.ac > photo-check.mjs` 后比对 `exterior.mjs`。提取器验证原 blob，仅接受该版本。运行预览或修改网格不需要下载原文件。
- 分发改编时，保留署名、原许可、无担保条款及具体变更和日期，按 GPL 提供下游修改及再分发权和完整相应可编辑源。请一并保留本目录与所依赖的构建源。若将来与其他程序合并分发，须先审查组合范围和许可相容性。本交付未进行发布或替整站指定许可。
