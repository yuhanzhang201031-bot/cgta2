# A2-001 · F-22 外观素材检索

从普通 M17 的现有机体开始。检索只核对候选的仓库元数据、说明与根目录 LICENSE，未下载、复制或打包第三方模型和代码。作者栏为该提交的 GitHub 作者账号，不能据此认定未署名模型的作者。未找到同时满足本机外观需求、授权明确且可直接配合现有展示节点的替换件。新增外观由本次在原模型上原创。原有资源沿用原包，许可未作重新声明。

## GitHub 仓库查找词

1. `"F-22" "3d model"`
   AbdoSaba/Floorplan223D、armanmine1391-sudo/F22_Fighter_Jet_Design、Papafra16/DelMorino-mod-for-FS22
2. `"F22" "three.js"`
   0x00LZ/F22_GLTF-3d-file、duyanh-nguyen-ngoc/angels-zero、EnzoQie/f22-raptor-3d
3. `"F-22" "gltf"`
   0x00LZ/F22_GLTF-3d-file
4. `"F-22" "blender"`
   FSGModding/Blender_FS22_UDIM_Visualization、simon23-12/AcedCombat
5. `"F22" "low poly"`
   未返回匹配项
6. `"raptor" "aircraft" license:mit`
   PSivaMallikarjun/Military-Aircraft-Satellite-Imagery-Classification-using-Deep-Learning-Custom-Datasets-
7. `"fighter jet" "3D" license:cc0-1.0`
   My-name-is-TJ/blimp-chicken-ds
8. `"aircraft" "textures" license:cc-by-4.0`
   未返回匹配项
9. `"fighter jet" "three.js" license:mit`
   AirsupHQ/airsup-lab、somyaranjansahoo6422/Game-using-Wispr-Flow、devtechedge/ionstorm-air-combat、Shinoo17/flight-control-lab、Mochiku444/operation-iron-skies、devtechedge/ionstorm-he
10. `"F-22" "model" license:mit`
   cynthiay0109/inf2209-humancentredtopicmodels-fa22、irsyadadam/DataRes-Application-F22、dutta-alankar/FB22-model-comparison、AbdoSaba/Floorplan223D、akashkthkr/CSE-576-Fall22-NLP-Dev-engers、skatzrskx55q/twm-orion-f22-f23

每组最多列六个检索结果。下表记录筛选过的八个候选，固定到检查时的提交。均未引入。

| 仓库 | 提交作者 | 固定提交 | 许可检查与取舍 |
| --- | --- | --- | --- |
| [armanmine1391-sudo/F22_Fighter_Jet_Design](https://github.com/armanmine1391-sudo/F22_Fighter_Jet_Design) | armanmine1391-sudo | [4038611cab2939b5627eb0fa7412cffcff6cc680](https://github.com/armanmine1391-sudo/F22_Fighter_Jet_Design/commit/4038611cab2939b5627eb0fa7412cffcff6cc680) | 根目录 LICENSE 未找到。说明为带电动部件的实体模型，超出纯视觉范围。 |
| [0x00LZ/F22_GLTF-3d-file](https://github.com/0x00LZ/F22_GLTF-3d-file) | 0x00LZ | [326c8931c4c64b528acbc93323121dc3928df76c](https://github.com/0x00LZ/F22_GLTF-3d-file/commit/326c8931c4c64b528acbc93323121dc3928df76c) | 根目录 LICENSE 未找到。示例说明未授予 GLTF 商用改作权。 |
| [duyanh-nguyen-ngoc/angels-zero](https://github.com/duyanh-nguyen-ngoc/angels-zero) | Dylanzsnut | [735786a79157cb2f0653cdff3739dcbc0f5ca39a](https://github.com/duyanh-nguyen-ngoc/angels-zero/commit/735786a79157cb2f0653cdff3739dcbc0f5ca39a) | MIT，版权人 Dylanzsnut。项目说明包含多类 GLB，未能单独核实 F-22 外壳来源和适配性。 |
| [EnzoQie/f22-raptor-3d](https://github.com/EnzoQie/f22-raptor-3d) | EnzoQie | [2d16f748c9e8c0be0e7bda642335de49bece5bd0](https://github.com/EnzoQie/f22-raptor-3d/commit/2d16f748c9e8c0be0e7bda642335de49bece5bd0) | 说明中的 MIT 只指 Three.js，未核实原创外形的授权。 |
| [simon23-12/AcedCombat](https://github.com/simon23-12/AcedCombat) | simon23-12 | [0890f7c10848050f5c71dd25827257219121ea39](https://github.com/simon23-12/AcedCombat/commit/0890f7c10848050f5c71dd25827257219121ea39) | 根目录 LICENSE 未找到，说明未确认资产许可。 |
| [My-name-is-TJ/blimp-chicken-ds](https://github.com/My-name-is-TJ/blimp-chicken-ds) | My-name-is-TJ | [36472bf0ce004f5f73df8400c6d0fd167c2f708d](https://github.com/My-name-is-TJ/blimp-chicken-ds/commit/36472bf0ce004f5f73df8400c6d0fd167c2f708d) | CC0 1.0，限作者自己的代码和资产。通用低模游戏飞机，缺少匹配现有机身的 F-22 外观部件。 |
| [AirsupHQ/airsup-lab](https://github.com/AirsupHQ/airsup-lab) | AirsupHQ | [e21864bda5a614ffae8d0a835518be8e2e571dce](https://github.com/AirsupHQ/airsup-lab/commit/e21864bda5a614ffae8d0a835518be8e2e571dce) | MIT，版权人 The lab authors。说明针对代码，未核实匹配本机的可用外壳素材。 |
| [Shinoo17/flight-control-lab](https://github.com/Shinoo17/flight-control-lab) | Shinoo17 | [f85f6d4093fcdcba43b03efc4a72084102902280](https://github.com/Shinoo17/flight-control-lab/commit/f85f6d4093fcdcba43b03efc4a72084102902280) | MIT，版权人 Patrapong。说明列出 F22_compact.glb，未单独核实模型来源及修改授权。 |
