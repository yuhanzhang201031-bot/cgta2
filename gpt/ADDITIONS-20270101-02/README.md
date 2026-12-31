# 01/01 building audit and independent art art and display code additions

23 original, inspected text-source/configuration files from five verified independent private art archives. No binary model, image, font, cache, generated data, weapon systems or game core. Original source paths and exact archived bytes retained.

- PA-178-building-identity-audit: source archive PA-178-214卷建筑身份去重及许可索引.zip; 2 files
- PA-182-MITSkyscraperRefine: source archive PA182-MIT原塔裙楼外观独立可选精修.zip; 5 files
- PA-0101-nichecourt: source archive PA-183-NicheCourt.zip; 6 files
- PA-184-MITSkyscraperFinish: source archive PA184-MIT原塔上层屋顶入口独立可选精修.zip; 4 files
- PA185-ivory-reed: source archive PA185-IvoryReed-IndependentArt.zip; 6 files

Use the companion private art archives with matching file paths and their full asset license / author notices. Blender 4.3.2, Python 3.12, Node 24, NumPy, Pillow, SciPy, fontTools and standard rendering tools may be needed (see PR #1 requirements). The title/gallery input data and images are separate generated/private inputs; run the corresponding prepare.py only with verified, licensed source art. The scripts are standalone art tools, not a unified game build. No gameplay, browser/device or FPS acceptance. PA178 requires the original private archive manifest and art ZIPs; it is a read-only verification utility, not assets. PA182/184 are two reversible refinements of the same source tower from wsparcie/procedural_buildings (MIT, attribution and original license inside the separate private source package). These files only include our authored refinement scripts, not their original Blender source. PA183/PA185 are two original standalone civilian exterior designs; project commercial-rights documentation remains conditional. Code licensing is separate from asset notices; no universal SPDX declaration is invented.
