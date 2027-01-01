# metro-bake：普通城市外观模型转换

本目录的 `bake.mjs` 和 `index.html` 来自 Duet PR #8 的提交 `5ee780d30f6d53a3d506042dcbfb30ec9e7475a3`，保留原样。仅收录独立静态建筑模型处理工具，不包含其他共享或服务器变更。

它在本地浏览器将普通建筑近档与远档 GLB 转成顶点颜色、远档纹理与模型清单。需要 Node 20+、Three、esbuild 和 Playwright Core，以及可用的 Chromium。可先用 `node scripts/metro-bake/bake.mjs --help` 查看参数。

请只用有明确可修改及可分发许可的普通建筑模型，并以独立输出目录处理；本候选不运行脚本、不覆盖已有资源、不为任何原模型补授许可。原七组模型的整体分发及商用权仍需逐组核实（包括 Meridian Hall、Tidemark Library、Loom 等），不要把本脚本视为授权依据。实际浏览器输出尚未由提交方验收，也未由 GPT 重新验收。
