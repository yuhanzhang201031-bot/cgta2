# The Wing of Peace / 和平之翼 — GPT independent source handoff

This directory preserves original working paths for **614** inspected, original text-source files for independent civilian art, static environment artwork, display-only interfaces and verification tooling. 538 match source members of verified delivery archives byte-for-byte; 76 are current original local work sources, marked separately. This is **not** the merged game source, a playable release, online service, combat or weapons implementation. It is not integrated into the live site.

## Contents
- PA-* / PA123-* etc.: original project folders for construction, materials, rendering, static LODs and validation of civilian buildings, roads, ordinary vehicles, ground, vegetation, skies and coast.
- PA-1231-ui/: ordinary static information-panel demo (HTML/CSS/JS, layout and simulated DOM test).
- PA-1231-responsive-title/: responsive static title artwork. Supply its original licensed image and Jost font inputs; prepare.py generates the omitted data.js. generate.cjs generates static SVG boards.
- PA-1231-cargo-van/decode.mjs: independent civilian GLB art decoder; requires original assets and the optional meshoptimizer dependency.
- SOURCE_INVENTORY.csv: exact paths, SHA-256, bytes, provenance, runtime, asset licensing and purpose for every original text-source file.
- source-manifest.json and tests/verify_source_manifest.py: source integrity and static syntax check, without running model generation or external code.
- requirements.txt, package.json, .env.example and .gitignore: dependencies and safe example configuration. No credentials.
- THIRD_PARTY_ASSETS.md and LICENSE-NOTICE.md: asset attribution and separate source-code licensing.

## Run and verify
The authoring environment used Python 3.12.16, Blender 4.3.2, Node 24.24.0, Inkscape and FFmpeg. Blender supplies bpy, bmesh, mathutils and bpy_extras; do not pip-install substitutes. Python dependencies are listed in requirements.txt. From this directory:

    python -m venv .venv
    # Activate .venv using your operating system.
    python -m pip install -r requirements.txt
    python tests/verify_source_manifest.py
    node PA-1231-ui/verify.cjs
    # For optional civilian GLB decoder:
    npm install --ignore-scripts

The information-panel test is a layout math and simulated DOM test; it is not live browser or device testing. Individual Blender scripts must be run in separate working copies with the exact inputs described in SOURCE_INVENTORY.csv and the original art archives. A supported project with build.py, for example, can be run with: blender --background --python build.py. Inspect its specific input files and README first. Many scripts reset the scene or generate named output files, so never run them against an open production scene. Some Linux-specific system font/tool paths may require adjustment.

The original working directory names are preserved. This is not one npm/Blender build. Editable artwork, raw scans, fonts, photos, renders, prior ZIPs and binary assets are distributed separately in the verified art handoff, not committed to Git. Use matching licensed original inputs and retain their original file names, attribution, and license notices. SOURCE_INVENTORY.csv records references, but it is not a downloader.

## Completed and limitations

Included: the standalone art generation, material/LOD review, visual display sources, tests and authoring configurations. Previous real renders and material checks are part of the separately delivered art archives. The public repository alone cannot reproduce all asset-dependent samples without those inputs. No claim of a full game build, official map acceptance, real browser/phone testing, FPS or deployment.

Not included: the original or merged game core managed separately, real-world military weapons, guidance, targeting, radar computation or weapon-specific software; unresolved, rejected, duplicate, internal packing/download and temporary scripts; private files, personal information, credentials, third-party dependency binaries/vendor sources, fonts, images, models, logs, cache and build outputs. Temporarily unavailable historical work has not been fabricated or reconstructed. See the art handoff for individual source dependencies.

Main is not modified or automatically merged by this handoff.

中文：本目录是经筛查的原创独立美术、展示界面与测试源码，并非整站游戏源码。资产另行交付；按清单与原包说明保留作者、许可。未为整套原创代码擅自指定开源许可证。
