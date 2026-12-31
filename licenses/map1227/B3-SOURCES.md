# B3 检索与素材来源

2026-12-27 使用 GitHub 仓库搜索，按名称与简介检索，单组最多五个结果。记录为本次返回情况。

1. `desert village gltf CC0`　本次返回 0 个仓库。
2. `warehouse glb CC0`　本次返回 0 个仓库。
3. `utility pole 3d models license:mit`　本次返回 0 个仓库。
4. `oasis palm models CC0`　本次返回 0 个仓库。
5. `desert terrain textures CC0`　本次返回 0 个仓库。
6. `road asphalt texture license:cc0-1.0`　本次返回 0 个仓库。
7. `wadi riverbed gltf`　本次返回 0 个仓库。
8. `modular buildings gltf CC0`　返回 4 个候选，未采用。

第八组涉及 iamnbutler/world-kit、kayquer/kit-cidade-lowpoly、aaaaamro594-cmyk/kit-cidade-lowpoly、Juanmaes83/kit-cidade-lowpoly。只检索到仓库信息，未确认具体模型与许可适合，均未引入。新增模型、线缆、民居、芦苇和材质算法为本次程序化制作，无新增第三方模型、贴图或运行时依赖。

继续引用 M18 已有资产。原始归档版本与 SHA-256 见 B3-说明.md。各项固定提交、原始链接、作者及版本核对记录随包附在对应的 SOURCES 文档，沿用底稿内署名。CC0-1.0.txt 随附。

- D1 地表图集，航拍沙纹 aerial_sand，Rob Tuytel。其余图集项目详见 D1-SOURCES.md。
- D2 asphalt_02，Rob Tuytel。rocky_gravel，Dario Barresi、Dimitrios Savva。详见 D2-SOURCES.md。
- D4 sand_02，Charlotte Baglioni。mud_cracked_dry_03，Dario Barresi、Dimitrios Savva。sandstone_cracks，Rob Tuytel。详见 D4-SOURCES.md。drift 为原图专用蒙版。
- D9 仓库外壳沿用 M18 自带的民用外观程序。其既有 concrete_floor_worn_001 署名 Dimitrios Savva、Rico Cilliers，详见 D9-SOURCES.md。
- 植被由 M18 grove.ts 生成。测试沿用 M18 锁文件的 Three.js、TypeScript、esbuild、Playwright Core，未打包依赖或浏览器。
