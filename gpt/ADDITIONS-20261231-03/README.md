# 12/31 final independent art and display code additions

51 original, inspected text-source/configuration files from eight verified independent private art archives. No binary model, image, font, cache, generated data, weapon systems or game core. Original source paths and exact archived bytes retained.

- PA-158-HorizonPatch: source archive PA158-晨榭庭远处城市山色地平线补件.zip; 3 files
- PA159-leaf-ground-layer: source archive PA159-ReversibleLeafUnderstory.zip; 3 files
- PA-160-water-art-pattern: source archive PA-160-Farwater-Reflection-Art-Patch.zip; 4 files
- PA-1231-atlas-extension: source archive PA-161-图鉴扩展18件原图及证据补件.zip; 8 files
- PA-1231-terrace-backdrop: source archive PA-162-Terrace-Distant-Art-Layer.zip; 6 files
- PA-1231-parking-facade-rework: source archive PA-1231-PA163-停车街景低楼侧墙返修-相对链接.zip; 9 files
- PA-164-CourtDetails: source archive PA164-晨榭庭共享广场民用美术细节补件.zip; 4 files
- PA-1231-public-atlas-fixture: source archive PA-166-公开源码无资产夹具与缺图降级.zip; 14 files

Use the companion private art archives with matching file paths and their full asset license / author notices. Blender 4.3.2, Python 3.12, Node 24, NumPy, Pillow, SciPy, fontTools and standard rendering tools may be needed (see PR #1 requirements). The title/gallery input data and images are separate generated/private inputs; run the corresponding prepare.py only with verified, licensed source art. The scripts are standalone art tools, not a unified game build. No gameplay, browser/device or FPS acceptance. The asset-free PA166 fixture runs with Node 18+ (node test.cjs); unlike the original catalogue, it needs no binary assets or real catalogue rows. Code licensing is separate from asset notices; no universal SPDX declaration is invented.
