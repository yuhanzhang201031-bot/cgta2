# F31 美术来源与许可

## 实际采用的 GitHub 几何

先查 GitHub 仓库和固定提交中的 README、LICENSE，再只读取选中的静态 GLB。以下三项来自 Kayque Rotondo 公开的 [Agribusiness & Agriculture 3D Props](https://github.com/kayquer/agribusiness-agriculture-3d-props/blob/31b3318ebd16f9818c170d263b7489b6a4fab30e/README.md)。项目公开发布可复用模型包，无需拆包游戏或执行仓库代码。三个部件各自的文件链接均固定在提交 `31b3318ebd16f9818c170d263b7489b6a4fab30e`。[该提交的 CC0 1.0 文本](https://github.com/kayquer/agribusiness-agriculture-3d-props/blob/31b3318ebd16f9818c170d263b7489b6a4fab30e/LICENSE) 已随包存为 CC0-1.0.txt。

| 文件和固定链接 | 作者 | 许可与义务 | 原始字节和 Git blob SHA | 本包取用与加工 |
|---|---|---|---|---|
| [hay_bales.glb](https://github.com/kayquer/agribusiness-agriculture-3d-props/blob/31b3318ebd16f9818c170d263b7489b6a4fab30e/models/hay_bales.glb) | Kayque Rotondo | CC0 1.0，允许使用、修改与再分发，署名可选，无相同许可要求 | 449940，`8dd317e9b20bb96cac06c42d1e7b5ed8b60c6199` | 草料篷车的方草捆与捆带，cargo.js 导出 bales，保留 240 个位置和 432 个三角面，供 LOD 0 使用。 |
| [hose_reel_irrigator.glb](https://github.com/kayquer/agribusiness-agriculture-3d-props/blob/31b3318ebd16f9818c170d263b7489b6a4fab30e/models/hose_reel_irrigator.glb) | Kayque Rotondo | CC0 1.0，允许使用、修改与再分发，署名可选，无相同许可要求 | 471796，`865628194d63f937acfce6d630df59725d5a9791` | 卷线拖拉机的卷盘、辐条与深色卷绕外观，cargo.js 导出 reel，保留 620 个位置和 1168 个三角面，供 LOD 0、1 使用。 |
| [ox_cart.glb](https://github.com/kayquer/agribusiness-agriculture-3d-props/blob/31b3318ebd16f9818c170d263b7489b6a4fab30e/models/ox_cart.glb) | Kayque Rotondo | CC0 1.0，允许使用、修改与再分发，署名可选，无相同许可要求 | 137988，`15ec06b616fee85ae3b29765448c825012adf243` | 木材跨运车的九根木料，cargo.js 导出 wood，保留 126 个位置和 216 个三角面，供 LOD 0、1 使用。 |

按连通几何选择上述部件，去除无关内容。坐标移到各自局部中心，取整、合并重复位置，按原始法线统一绕序，将顶点颜色转为逐面颜色。车辆建模时再次调整比例、色调和摆放。没有采用整套农场、农机、牛车或灌溉装置。三个文件在同一提交复取后，与第一次取得的内容一致。未引入上游程序、商标贴图或运行时下载。

## 车身检索和取舍

下列检索均通过 GitHub 仓库搜索执行。检索结果仅代表检查过的候选，无法证明全网不存在其他模型。没有确认同时满足时代造型、所需轮廓、可修改再分发和来源清楚的对应整车。主体使用本组新绘制的截面、曲面、拼板和配色。

| 车辆 | GitHub 查询词 | 取舍 |
|---|---|---|
| 麦垛 | 1940s canvas truck 3D model / low poly truck / vintage truck | 需要带起伏布面的弧形篷架、开放尾部和捆扎货物。保留合适的 CC0 草捆，另做车壳。 |
| 白溪 | vintage milk tanker blender / milk tanker 3d | 农业包中的罐车为长挂车构形。这里选择短车头、椭圆罐体和后双轴的一体外壳。 |
| 榆湾 | woodie wagon 3d model / vintage car blender / woodie wagon blender | 未确认可用的木框旅行车。另做三段木框、车顶行李和尾部备胎。 |
| 晨炉 | mobile bakery 3d model / CC0 vehicles | 查询到烘焙菜单和玩具售卖车。自制敞开式外摆摊、遮篷和面包。 |
| 赭石 | vintage crawler dozer 3D model / bulldozer blender | 未命中可直接采用的敞棚履带工程外观。自制短履带、弧面宽铲与遮棚。 |
| 砾雀 | site dumper low poly / low poly truck | 匹配到的垃圾车项目没有所需的前置料斗与小后轮轮廓。 |
| 赤轮 | vintage tractor 3d model / CC0 tractor / tractor 3d model license:cc0-1.0 | 候选多为现代农机或插画。仅取 CC0 卷盘局部外观，车体和双轮挂架另绘。 |
| 松架 | lumber straddle carrier 3D / low poly vehicles | 农业包的装载木材车辆采用长车体。这里改用高架跨运剪影，取另一 CC0 素材中单独的木料。 |

另查了 `vintage tractor blender`、`tractor 3d model license:mit`、`vintage truck license:cc0-1.0`、`1940s vehicles blender`。

## 选型时核看的其他仓库

下表列检查时的仓库作者或维护者及提交。均未采用文件，无由其产生的再分发义务。未核准的候选没有据此推断获得授权。

| 固定提交 | 许可记录 | 排除理由 |
|---|---|---|
| [Vuena/free-low-poly-toy-cars-cc0](https://github.com/Vuena/free-low-poly-toy-cars-cc0/tree/833c8ed7b16431198b15ea0caef910a08014f1ef) | Vuena，CC0 1.0，署名可选 | 玩具比例的五款车辆，冰淇淋车与外摆式面包房造型不符。 |
| [zuujis-cc0/polyhaven-models-vehicles-and-transport](https://github.com/zuujis-cc0/polyhaven-models-vehicles-and-transport/tree/9ba3ecc2d25c0c5129c88264a329eb88f70b51f8) | Poly Haven 多位作者，zuujis-cc0 镜像，CC0，署名可选 | 目录有罩布下的轿车、轮圈等，未列匹配整车。 |
| [zuujis-cc0/free-game-assets-cars](https://github.com/zuujis-cc0/free-game-assets-cars/tree/774cdecea3f40acc16feb795320acf329f13040c) | zuujis-cc0，CC0，署名可选 | 三维车为赛车，拖拉机等属于等距插画。 |
| [sameerabit/godot-vehicle-models](https://github.com/sameerabit/godot-vehicle-models/tree/182dad7a26685b8d9320effd701b1ca9a30f1b50) | sameerabit，MIT，再分发需保留版权和许可声明 | 现代箱式货车与农用车题材，Godot 脚本模型，无本组需要的年代造型和卷盘组合。 |
| [Ivanopulo124/Blender-3D-truck-project](https://github.com/Ivanopulo124/Blender-3D-truck-project/tree/9b9b02bcb6d0cbcfdc6e4d58aa64242b4d271b65) | Ivanopulo124，授权未确认 | README 只说明可下载和打开，未确认修改再分发权。 |
| [MusharratTabassum/Vintage-Car-Model](https://github.com/MusharratTabassum/Vintage-Car-Model/tree/54742f28f74d39b783223e26fefcb724c2bac75b) | MusharratTabassum，授权未确认 | README 描述为在制的复古轿车，未确认修改再分发权。 |
| [vishwaMoger/Dump_Truck](https://github.com/vishwaMoger/Dump_Truck/tree/27537c82da4db7cdbeacae625a9d4c21de88715e) | vishwaMoger，未核准模型许可 | 垃圾车游戏项目，无需提取游戏模型。 |
| [SamPurna023/ar-bakery-menu](https://github.com/SamPurna023/ar-bakery-menu/tree/63fa086bfa3c1bf8f794976d2563bdd0a1cadab5) | SamPurna023，未核准模型许可 | 增强现实菜单，无流动面包房整车。 |

## 运行依赖与自制部分

- [Three.js 0.186.1](https://registry.npmjs.org/three/-/three-0.186.1.tgz) 沿用 v0 的 package-lock.json 固定版本。© 2010–2026 three.js authors，MIT。再分发其代码或实质部分时需保留版权和许可声明，见 THREE-LICENSE.txt。未把依赖源码装入本包，也未新增渲染依赖。
- 除表列片段外，车辆主体、几何辅助件、配色、材质、预览及自检均为本次新作。原项目和自制部分未另行对外授予 CC0。网页仅调用系统字体，没有分发字体、音频或第三方图片。对照图由本组预览画面排版生成。
