# A2-004 · F-15EX Eagle II 外观候选

## 接入范围

基于普通版 Wings-of-Peace-V175M17-Source.zip 的 wings-of-peace 目录。SHA-256 为 363D2C7BFCBC5E16D3BD6B7990D91B47A6B0EB9884798EA62CF81B5C5597EDF2。

补丁.diff 是完整补丁，在干净源码根目录运行 git apply --check 后应用一次即可。源码包保留新增的 src/client/render/eagleExFinish.ts 和仅含 models_air.ts 两行接入的「视觉接入.diff」，供手工合并。两种方式任选一种。保留其他机型的接入，避免拿共用文件整份覆盖。

本次以现有 F-15 双座程序机身为底，沿用原有外形绘制、舵面、轮架和舱盖动画。在 buildJet 中只对 def.id === 'f15ex' 接入。原创的尾翼根部、机翼与机腹过渡外皮跟随现有涂装，EX / 004 为虚构展示编号，蓝灰与赭色条带、舱侧标记和门缝由本地绘画工具生成。舱盖、机鼻和外部喷口用本机型独立的材质副本。远景采用简化尾根和喷口暗面。保留原始近景喷口 GLB、起落架 GLB 和现有动态节点。静态门缝画在完整外壳上，开合仅作展示。

## GitHub 素材核查

在 GitHub 仓库检索中使用下列八组词。只查公开来源和许可，未下载其他项目的游戏模型、代码或贴图。

1. "F-15EX" "3D"
2. "Eagle II" "glTF"
3. "F-15E" blender
4. "F-15" "three.js"
5. "F15" "low poly" aircraft
6. "F-15" "glb" in:readme
7. "F-15" "CC0" aircraft in:readme
8. "F-15" "CC BY" model in:readme

|来源或作者|来源给出的许可|取舍|
|---|---|---|
|[Innerscene 3D Parts Library](https://www.innerscene.com/tools/library/3d-parts/f-15-eagle-fighter-jet-e1d11142)，[aidenheo 的素材表](https://github.com/aidenheo/sky-flight/blob/main/README.md)|该表标注 CC0|通用 Eagle，说明中标明舵面未拆分，替换会丢失现有展示动作。未采用。|
|[Uxman，F 15 C (Pixy)](https://sketchfab.com/3d-models/f-15-c-pixy-b31c02e554f74ab68aa8610334c744c3)，[salmonashimi3 的来源表](https://github.com/salmonashimi3/skythunder-cc-by/blob/main/README.md)|该表标注 CC BY 4.0|C 型与本项目双座 EX 外观不同。未采用。|
|[mint.gg，Modern Fighter Jet](https://mint.gg/free-3d-models/modern-fighter-jet)，[hummingbird-9 来源表](https://github.com/hummingbird-9/Crimson-Skies/blob/main/assets/licenses/AIRCRAFT-MODELS-CC0.txt)|来源表标注 CC0 1.0|通用机体，未确认适用于本作双座舱盖及可动部件。未采用。|
|[cebrailbagatarhan](https://github.com/cebrailbagatarhan/web-flight-simulator) 引用 SIpriv 的低模|项目标注自定义非商业条款|排除，未采用。|

许可信息仅用于候选筛选。没有适合直接替换现有双座可动模型的 EX 专用素材。无新增外部依赖或第三方资产。项目既有 src/client/ext/g2-f15/SOURCES.md 标明外壳由和平之翼 Dot G2 原创，轮胎外形沿用 M17 的 [Zuujis 资产](https://github.com/zuujis-cc0/free-game-assets-aircraft/blob/cddc2d7cea6b4bd1ec58a7e4a255e4532a7da48f/models/f15/f15.glb)（Created by Codex for Zuujis，CC0 1.0）。可在 src/client/ext/n-gear/SOURCES-M14.md、CREDITS.md 和 CC0-1.0.txt 核对。渲染依赖沿用项目锁定的 [three.js](https://github.com/mrdoob/three.js)（three.js authors，MIT）。新增代码和展示图为本项目本次制作。
