# A2 火山海岸素材来源

## 实际使用的公开模型

[Kayque Rotondo 的 Nature & Countryside Low Poly 3D Models](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/README.md) 发布于 GitHub 仓库 `kayquer/nature-countryside-low-poly-3d-models`。按 [CC0 1.0 Universal](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/LICENSE) 使用。固定提交 `b0a362a284ca48d5d4dd2e6036de2ac5468183c2`。包内 `cc0/CC0-1.0.txt` 是该版本许可原文，Git blob 为 `6ca207ef004cb69d03041e7e5c288a2be4968045`。

|原文件与固定链接|Git blob|用途|
|---|---|---|
|[rock.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/rock.glb)|`2a8c36f38569054cb07cc457aff724ff40cc25d1`|湿岸玄武岩和碎石堆|
|[bush_green.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/bush_green.glb)|`d398cb0bcce3f616ddb1990209214d0de2bcdd76`|低矮灌丛和草地边界|
|[grass_tuft_dry.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/grass_tuft_dry.glb)|`61f385f5a0fd046614cba7eed03b486a0d6d2781`|近景耐旱草丛|

原 GLB 保存在 `cc0/`，三份内容已按固定版本逐项核验 Git blob。构建时读取位置，合并同位置顶点，按各自表面高度定位，再变化尺度、朝向、底部遮蔽和色调，重算法线，按类型合批。地貌、火山口、岸缘、地表着色与浪花由 A2 自行编写。海面和岩层颜色贴图由构建器直接生成。未使用真实地理数据、无许可模型或 GPL 内容。

## 复拍环境

- 对照基线为用户提供的 `Wings-of-Peace-V175M9-Source.zip`，只读独立副本与原件 SHA-256 同为 `178fcd8c33a564d9b519d297cb6fe484096da92c4fa15e1d33198c890cd1f6b1`。归档完整性测试覆盖 2,156 项。未取得项目的 Git 提交号，使用包哈希固定版本。
- 原景取自包中 `wings-of-peace/src/client/ext/histmaps/` 的 ash 章节。新旧共用原项目天空、时间、照明方向、颗粒纹理与机位。项目文件仅从本地基线读取，权属沿用项目原有约定。交付包内未复制该项目代码或纹理。
- 实渲采用同包 `maprework-eastport/vendor/three.module.min.js`。[three.js authors · r170](https://github.com/mrdoob/three.js/blob/beab9e845f9e5ae11d648f55b24a0e910b56a85a/build/three.module.min.js) 固定提交 `beab9e845f9e5ae11d648f55b24a0e910b56a85a`，[MIT](https://github.com/mrdoob/three.js/blob/beab9e845f9e5ae11d648f55b24a0e910b56a85a/LICENSE)。已核对本地与 GitHub 文件 blob 同为 `282d1087068fab752a7e59b65aaa61c8b0a4be8c`，许可原文见 `THREE-MIT.txt`。包中未重复分发引擎。

## GitHub 检索记录

先按下表对 GitHub 公开仓库做 16 组检索，每组最多显示前五项。表内给出代表结果或本次返回空的记录。未发现能直接满足虚构火山海岸、可核实许可和双档几何预算的整岛模型，因此只采用可核实的独立植物与岩石。

|序号|仓库检索词|本次代表结果|
|---|---|---|
|1|[volcanic island gltf](https://github.com/search?type=repositories&q=volcanic%20island%20gltf)|本次未返回仓库|
|2|[volcano island terrain 3d](https://github.com/search?type=repositories&q=volcano%20island%20terrain%203d)|本次未返回仓库|
|3|[basalt rocks cc0](https://github.com/search?type=repositories&q=basalt%20rocks%20cc0)|本次未返回仓库|
|4|[black sand beach texture](https://github.com/search?type=repositories&q=black%20sand%20beach%20texture)|本次未返回仓库|
|5|[island terrain generator threejs](https://github.com/search?type=repositories&q=island%20terrain%20generator%20threejs)|[DarkShadow1107/Island-terrain-Generator-ThreeJS](https://github.com/DarkShadow1107/Island-terrain-Generator-ThreeJS)|
|6|[shoreline foam threejs](https://github.com/search?type=repositories&q=shoreline%20foam%20threejs)|[LeanEntropy/cozywater](https://github.com/LeanEntropy/cozywater)|
|7|[low poly nature pack gltf](https://github.com/search?type=repositories&q=low%20poly%20nature%20pack%20gltf)|本次未返回仓库|
|8|[procedural vegetation island](https://github.com/search?type=repositories&q=procedural%20vegetation%20island)|[cgr-ai/terrain_world_fable](https://github.com/cgr-ai/terrain_world_fable)、[EnzoT454/generation_paysage](https://github.com/EnzoT454/generation_paysage)|
|9|[low poly volcano model](https://github.com/search?type=repositories&q=low%20poly%20volcano%20model)|本次未返回仓库|
|10|[island terrain cc0](https://github.com/search?type=repositories&q=island%20terrain%20cc0)|[AsPJT/VoronoiIsland](https://github.com/AsPJT/VoronoiIsland)|
|11|[volcano threejs](https://github.com/search?type=repositories&q=volcano%20threejs)|[macuseri686/Vulcan-Volcano-Simulator](https://github.com/macuseri686/Vulcan-Volcano-Simulator)、[ZappaBoy/Volcanoes2threejs](https://github.com/ZappaBoy/Volcanoes2threejs)|
|12|[volcanic island](https://github.com/search?type=repositories&q=volcanic%20island)|[timetocode/volcanic-island-generator](https://github.com/timetocode/volcanic-island-generator)、[CU-Boulder-Computational-Geomorphology/volcanic-island-model](https://github.com/CU-Boulder-Computational-Geomorphology/volcanic-island-model)|
|13|[low poly island threejs](https://github.com/search?type=repositories&q=low%20poly%20island%20threejs)|[nextgtrgod/threejs-floating-island](https://github.com/nextgtrgod/threejs-floating-island)、[Dheerajkumar129/treasure-quest](https://github.com/Dheerajkumar129/treasure-quest)|
|14|[cc0 3d nature](https://github.com/search?type=repositories&q=cc0%203d%20nature)|[Touhid-HZ/shooter-asset-library](https://github.com/Touhid-HZ/shooter-asset-library)、[kayquer/nature-countryside-low-poly-3d-models](https://github.com/kayquer/nature-countryside-low-poly-3d-models)|
|15|[tropical island glb](https://github.com/search?type=repositories&q=tropical%20island%20glb)|[a0894103/kart-island-assets](https://github.com/a0894103/kart-island-assets)|
|16|[volcanic terrain procedural](https://github.com/search?type=repositories&q=volcanic%20terrain%20procedural)|[timetocode/volcanic-island-generator](https://github.com/timetocode/volcanic-island-generator)、[vrum/volcanic-island-generator](https://github.com/vrum/volcanic-island-generator)|

### 分支、历史提交和取舍

表内链接均为固定提交。对带历史链接的仓库回查了旧版 README，并检查了分支列表。另核对了 nextgtrgod 的 gh-pages 分支入口 `index.html`，blob 为 `10712aec288a92a94c0d2b32efe52a00b36d4322`。

|仓库 / 当前核对版本|分支|旧版 README|取舍|
|---|---|---|---|
|[kayquer/nature-countryside-low-poly-3d-models · b0a362a284](https://github.com/kayquer/nature-countryside-low-poly-3d-models/commit/b0a362a284ca48d5d4dd2e6036de2ac5468183c2)|main|[fccf668b1f](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/fccf668b1f46ee52d04c25a02ef2e318277b12a2/README.md)|CC0 1.0，Kayque Rotondo。采用上表三件独立素材。|
|[timetocode/volcanic-island-generator · ee5d4a95ea](https://github.com/timetocode/volcanic-island-generator/commit/ee5d4a95ea3dbf25394b0efc56c49a30dfd5ee42)|master|—|网页生成器。未在根目录核实 LICENSE，未采用。|
|[DarkShadow1107/Island-terrain-Generator-ThreeJS · f449cba471](https://github.com/DarkShadow1107/Island-terrain-Generator-ThreeJS/commit/f449cba47144c54dfc777a289bdb45872703a641)|main|[6ca9cd680a](https://github.com/DarkShadow1107/Island-terrain-Generator-ThreeJS/blob/6ca9cd680a497d380b33df55a1d044748f125ed8/README.md)|MIT，DarkShadow1107。生成器缺少可直接使用的同构双档成品。|
|[LeanEntropy/cozywater · 01a0a82fe7](https://github.com/LeanEntropy/cozywater/commit/01a0a82fe700d16452d4d4d13c2346509658e471)|main|[311ff8cd0e](https://github.com/LeanEntropy/cozywater/blob/311ff8cd0ed533ed8279e33c6ae1ed56d561dfff/README.md)|MIT，Ohad Barzilay (Civax)。水体库，未引入其代码或运行依赖。|
|[AsPJT/VoronoiIsland · 01c1330f12](https://github.com/AsPJT/VoronoiIsland/commit/01c1330f12d05b0c23b06bde80238feaa0599dc6)|master|[0e5a5060f9](https://github.com/AsPJT/VoronoiIsland/blob/0e5a5060f9409d93fb1fae064abbddd28578ccb6/README.md)|CC0 1.0，AsPJT。Voronoi 地形模板，地貌风格和输出不匹配。|
|[a0894103/kart-island-assets · 7c2d2549f9](https://github.com/a0894103/kart-island-assets/commit/7c2d2549f97250a005418b77521346c79973087f)|main|—|卡通场景包。未在根目录核实 LICENSE，未采用。|
|[nextgtrgod/threejs-floating-island · f301d6017a](https://github.com/nextgtrgod/threejs-floating-island/commit/f301d6017aa01f98816e9c8df716eaed1ba5139a)|gh-pages, master|[62927eb779](https://github.com/nextgtrgod/threejs-floating-island/blob/62927eb7794eb66bfbb8823c08064dacf1ce5f63/README.md)|漂浮岛风格。未在根目录核实 LICENSE，未采用。|
|[macuseri686/Vulcan-Volcano-Simulator · 15953f4c09](https://github.com/macuseri686/Vulcan-Volcano-Simulator/commit/15953f4c09d29258b9c3874c2dfa54234dfaa26e)|main|—|交互式模拟器。未在根目录核实 LICENSE，未采用。|
