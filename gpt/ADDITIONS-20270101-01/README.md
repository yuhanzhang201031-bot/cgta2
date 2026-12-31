# 01/01 independent art and display code additions

17 original, inspected text-source/configuration files from four verified independent private art archives. No binary model, image, font, cache, generated data, weapon systems or game core. Original source paths and exact archived bytes retained.

- PA-174-CourtNight: source archive PA174-晨榭庭夜景可撤回柔光候选.zip; 7 files
- PA-175-local-webkit-test: source archive PA-175-本地浏览器环境阻塞及中文输入补件.zip; 4 files
- PA176-meadow-ground: source archive PA176-NearGroundOptionalArt.zip; 3 files
- PA-177-VerdeWindow: source archive PA177-青折角两窗静态玻璃层次可选试样.zip; 3 files

Use the companion private art archives with matching file paths and their full asset license / author notices. Blender 4.3.2, Python 3.12, Node 24, NumPy, Pillow, SciPy, fontTools and standard rendering tools may be needed (see PR #1 requirements). The title/gallery input data and images are separate generated/private inputs; run the corresponding prepare.py only with verified, licensed source art. The scripts are standalone art tools, not a unified game build. No gameplay, browser/device or FPS acceptance. PA175 is a minimal Chinese IME input fix for the asset-free PA166 offline ordinary catalogue. From the gpt/PA-175-local-webkit-test directory run node test-ime.cjs ../PA-1231-public-atlas-fixture, which uses the unchanged PA166. The existing public source-only fixture remains unchanged. PA176 and PA177 are conditional static reference swatches, not approved model replacements. Code licensing is separate from asset notices; no universal SPDX declaration is invented.
