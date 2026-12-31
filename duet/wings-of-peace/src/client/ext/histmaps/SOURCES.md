# D1 来源和许可

## 收录的第三方模型

四件均为 Kayque Rotondo 主动公开的独立模型包 [Nature & Countryside Low Poly 3D Models](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/README.md)，检索词为 `CC0 rocks glb`。该包由作者的游戏代码生成并单独授权发布。本补丁从作者的模型目录直接获取 GLB，没有拆包任何游戏。原文件未随包重复分发。

固定版本为 [b0a362a284ca48d5d4dd2e6036de2ac5468183c2](https://github.com/kayquer/nature-countryside-low-poly-3d-models/commit/b0a362a284ca48d5d4dd2e6036de2ac5468183c2)。逐件核对该版本的 Git blob ID，包括 [许可证](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/LICENSE) `6ca207ef004cb69d03041e7e5c288a2be4968045`，原文见 [CC0-1.0.txt](CC0-1.0.txt)。

| 原文件 | 作者 | 授权 | 处理和用途 | Git blob ID |
| --- | --- | --- | --- | --- |
| [rock.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/rock.glb) | Kayque Rotondo | [CC0 1.0](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/LICENSE) | 滩石、碎石和海蚀柱底座，20 面，焊接为 12 个位置顶点，分火山与白崖两类材质 | `2a8c36f38569054cb07cc457aff724ff40cc25d1` |
| [grass_tuft_dry.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/grass_tuft_dry.glb) | Kayque Rotondo | [CC0 1.0](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/LICENSE) | 干草，12 面，16 个位置顶点，分别按作物和沿岸草丛着色 | `61f385f5a0fd046614cba7eed03b486a0d6d2781` |
| [broadleaf_tree_large.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/broadleaf_tree_large.glb) | Kayque Rotondo | [CC0 1.0](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/LICENSE) | 阔叶树，104 面，62 个位置顶点，区分树冠和树干。远树保留 44 面，精细近树另加原创枝叶片 | `2933275a4d9f82486230e5137e51c511039895d9` |
| [bush_green.glb](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/models/bush_green.glb) | Kayque Rotondo | [CC0 1.0](https://github.com/kayquer/nature-countryside-low-poly-3d-models/blob/b0a362a284ca48d5d4dd2e6036de2ac5468183c2/LICENSE) | 灌木，40 面，24 个位置顶点，按环境调整色温、比例和朝向 | `d398cb0bcce3f616ddb1990209214d0de2bcdd76` |

上述 CC0 资产可使用、修改和再分发，作者欢迎署名，本清单保留署名。四件均无 GPL 或相同方式共享条款，不要求附游戏源码。部分地区不可放弃的权利及第三方商标等以许可原文为准。仅导出位置数据与三角索引至 `botanics.js`，坐标按毫米量化，构建时还原为米并重算法线。源包自带的纹理、原顶点色和游戏逻辑均未导入。

## GitHub 检索及自行制作的部分

先查 GitHub 仓库，再决定选用物件和自建地貌。仅表中收录项进入补丁，无授权不明的外部资产。下列为评估过的代表性候选，均未使用其源码、数据或图像。

| 美术项及检索词 | 候选和许可 | 判断 |
| --- | --- | --- |
| 火山、黑沙与岸线。 `volcanic black sand island low poly gltf`、`volcano gltf CC0`、`volcano 3d model` | Bane Sullivan 的 [Damavand Volcano](https://github.com/banesullivan/damavand-volcano)，[MIT](https://github.com/banesullivan/damavand-volcano/blob/master/LICENSE) | 前两组未返回合适仓库，宽搜候选是特定真实火山的可视化。自行创建不对称火口、径向冲沟、潮线和玄武质岸坡。 |
| 田野、麦作、草垛。 `steppe wheat fields trees gltf CC0`、`CC0 wheat gltf`、`wheat field 3D` | Daiwei Zhang、Joaquin Gajardo Castillo、Tomislav Medic 的 [Wheat-3DGS](https://github.com/zdwww/Wheat-3DGS)，主库 [MIT](https://github.com/zdwww/Wheat-3DGS/blob/main/LICENSE.md)，3DGS 有[独立许可](https://github.com/zdwww/Wheat-3DGS/blob/main/LICENSE_3DGS.md)，说明还列出 YOLOv5 的 AGPL-3.0 | 前两组未返回合适仓库，候选为农作物重建研究，缺少可直接使用的连片田地模型。自行制作地面起伏、异色田块、垄纹、收束草垛与树缘。 |
| 白崖与海蚀柱。 `chalk cliffs coast gltf CC0`、`cliff gltf` | [SeedRock](https://github.com/reed-soul/SeedRock) 贡献者，[MIT](https://github.com/reed-soul/SeedRock/blob/master/LICENSE)。Andreas Burbach 的 [StoneGenerator](https://github.com/AndreasBurbach/godot-stone-generator)，[MIT](https://github.com/AndreasBurbach/godot-stone-generator/blob/main/LICENSE) | 窄搜未找到合适成品，候选分别是 WebGPU 和 Godot 的生成器。为统一断面与海面采样，自建白垩层、悬崖凹凸、草帽、崖脚碎石带和海蚀柱。 |
| 自然物配景。 `nature kit CC0 models`、`low poly nature kit`、`CC0 grass model`、`3d assets tree gltf`、`CC0 rocks glb` | [Kenney 资产镜像](https://github.com/shorepine/kenney) 的 README 标注原作者 Kenney、CC0。最终选择上表同一作者发布的四个物件 | 采用坐标约定一致、可逐件核对提交及许可的作者仓库。未使用镜像或建筑、设施。 |

D1 原创部分包括局部虚构地貌、草垛、树缘几何、取景、界面、着色器、程序纹理和自测。三张 `*-sky.webp` 来自离线程序噪声云层体采样和分层光照，每张 4608 × 768，覆盖一周方位与 −2° 至 58° 仰角。`grains.png` 是 1024 × 1024 的平铺四通道数据纹理，前两通道承载不同尺度的噪声，后两通道承载海面斜率。没有真实地理采样、历史地图、照片、屏幕截图或受限游戏素材。CC0 仅指上表外来物件，未给项目其他部分另设许可。

## 运行与验收依赖

- 复用项目已有 [Three.js](https://github.com/mrdoob/three.js) 0.186.1，three.js authors，[MIT](https://github.com/mrdoob/three.js/blob/r186/LICENSE)。分发该库或其实质部分时保留版权和许可原文。托管 175 已有 `licenses/three.txt`，D1 不替换它。
- 自动验收可选用 Microsoft 的 [Playwright Core](https://github.com/microsoft/playwright)，[Apache-2.0](https://github.com/microsoft/playwright/blob/main/LICENSE)。未打包 Playwright、浏览器或任何依赖副本。第三方测试工具单独再分发时应依相应许可保留声明。
