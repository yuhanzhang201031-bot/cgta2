# G4 建筑检索与素材署名

## 选型

模型检索优先在 GitHub 仓库搜索中进行。第一轮每组最多 8 个结果，第二轮每组最多 6 个。下表只列本次取得的结果，零条表示该次检索没有返回候选。未将脚本仓库的开源许可证推定为全部三维资产许可证。G2 的候选不计入本批，G3 仅用于目视比照近景完成度。

|检索表达式|返回的仓库或名称|
|---|---|
|photorealistic building glb|0 条|
|skyscraper gltf CC0|0 条|
|city buildings PBR|eldinor/downtown|
|office tower glb|0 条|
|architecture skyscrapers gltf|0 条|
|photogrammetry building CC0|1ksn1ks/realworld-parts|
|curtain wall tower three.js|0 条|
|modern office building blender|0 条|
|skyscraper assets CC-BY|0 条|
|office building 3D models glb in:readme license:mit|higgsfield-ai-prompt-skill、Top-AI-Tools、blender-kiln、Game-Anything、Claude-skills-for-Computational-Designers、collective-ai-tools、laravel-file-viewer、awesome-mcp-servers|
|skyscrapers glb in:readme license:cc0-1.0|yangzhou-chaofan/awesome-gpt6-astra-game-prompts、JackChen-me/awesome-gpt-6.3-astra-blender、AtlasCloudAI/awesome-gemini-omni-prompts、loocnguyn/awesome-free-roblox-assets、zencolab/awesome-gemini-omni-prompts、umairbari/awesome-gemini-omni-prompts|
|office buildings gltf in:readme license:cc-by-4.0|constructelligence-lab/open-source-construction-tools、mattvlr/little-rock-buildings、totokim222111/backrooms-maps、tioraicom/ai-tools-dataset、kafkaigiken/awesome-mcp-servers-japan|
|skyscraper glb assets in:readme license:apache-2.0|munimtechnologies/munim-maps、8bitkevin/IQ-City-main、Henkek221/orbis、ukohaemmanuel/munim-maps|

固定提交复核如下。作者列按仓库所有者或 README 明示的资产创作者记录。下列代码与模型均未打入 G4。

- [eldinor/downtown](https://github.com/eldinor/downtown/tree/5f24f58c984f4f950cef38d129b47b6c4566390a)，Quaternius 的 Downtown City MegaKit 由仓库标明 CC0。为通用街区组件与 Babylon.js 材质试验，未以其模型或着色器作为本组高层。
- [1ksn1ks/realworld-parts](https://github.com/1ksn1ks/realworld-parts/tree/a3d3773623090477acc8351ec7191925c1c3d0dc)，README 声明 CC0 1.0。组件与生成器库，缺成套高层塔身。
- [mattvlr/little-rock-buildings](https://github.com/mattvlr/little-rock-buildings/tree/8f10cd22a82914c091d1421dd1f871714ae15687)，仓库记录特定城市的历史建筑，排除真实城市复刻。未对单个资产额外授权作推断。
- [munimtechnologies/munim-maps](https://github.com/munimtechnologies/munim-maps/tree/69e3de3ff064acdcf2bb3e7b193e7be1cb047f44)，Apache-2.0 地图工具，未确认有符合所需轮廓且另有清晰资产授权的现成办公楼。

## 实际使用的素材

十二套外观、手绘字标笔画、几何、窗内视差、昼夜分组和视觉接入为本次原创。没有导入第三方建筑网格或游戏拆包内容。以下原始素材为 CC0 1.0，可商用和修改。许可全文见同目录 CC0-1.0.txt。逐文件 SHA-256、原图出处、固定提交链接和 Git blob 见 sources.json。

- [ambientCG 的 CC0 说明](https://docs.ambientcg.com/license/)与[许可全文](https://creativecommons.org/publicdomain/zero/1.0/legalcode)。作者 Lennart Demes。采用 [Concrete034](https://ambientcg.com/a/Concrete034)、[Rock058](https://ambientcg.com/a/Rock058)、[CorrugatedSteel009](https://ambientcg.com/a/CorrugatedSteel009)、[PavingStones150](https://ambientcg.com/a/PavingStones150) 的 1K 颜色、OpenGL 法线和粗糙度图。12 张 JPEG 的 Git blob 均与 [OmniTender-Systems 镜像固定树](https://github.com/OmniTender-Systems/game-visual-assets/tree/8d5e1881b519d2f1f7573cebf9a86798067d149a/vendor/ambientcg) 一致。混凝土、压型金属和铺石来自本机已有 ambientCG 原始压缩包，Rock058 从该固定提交获取。按建筑立面调亮石纹、降低金属色差，颜色保留 1024²，法线与粗糙度降为 512²。细部使用顶点着色及不同法线强度。
- [Poly Haven 许可](https://polyhaven.com/license)明确其 HDRI 为 CC0。Greg Zaal 拍摄的 [Potsdamer Platz](https://polyhaven.com/a/potsdamer_platz) 用于观察弧面玻璃、入口与石材之间的比例，并提供反射中的街景。[Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06) 提供天空云层。两张 1K HDR 取自本机已有的原站素材缓存，原站未提供 Git 提交，以文件 SHA-256 固定。经色调映射、天空混合后生成 1024 × 512 WebP。两张图仅提供环境颜色与反射，楼体及预览街道均为虚构。未用网站缩略图和标志。
- GLB 另将同源贴图转 JPEG，近档色图 512²、法线及粗糙度 256²，远档色图 192²、法线及粗糙度 96²。玻璃采用同源反射的静态替代。灯光、视差和随观察方向改变的天空反射请看项目 TS 版本。

源码包同附 original/ 中实际所用 14 个原始文件，便于离线核对。Three.js、esbuild、TypeScript、Playwright 使用 M18 项目依赖，交付中无其运行库副本。
