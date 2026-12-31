# F11 折潮 · 外观查重与许可记录

## 起点与范围

唯一项目输入为 Wings-of-Peace-Merged-Source.zip v0。本地已存副本的 Library 扩展属性、版本、字节数和散列均与指定值相符。只读 ZIP 目录和必要的外观相关文本。库版本由锁文件单独核对。

- Library ID `libfile_fde3_f-fa940a48f84481918b355ed01353f1dc_d2afef14e7f081918f99ba6d97ba2245`
- 指定 File ID `file_00000000a7c09211ba12b1843fbc60a1`
- SHA-256 `106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`
- 21,972,211 字节，974 文件，44 目录。未解压或运行该游戏。

## 查重结论

先查外观目录、名称、别名、几何定义，再查素材，最后建模。F11 没有指定真实型号或数量，本次取一架原创虚构造型。使用独立 ID `f11_tidefold`，名称「折潮 / Tidefold」。

扫描 51 个相关文本文件和全包路径，包括中英日名称表、机库名录、正式外观、贴花与几何入口。按大小写和常见分隔符检查了「折潮」、Tidefold、六代、6th gen、sixth generation、概念以及同类名称缩写，结果为零处命中。单独的 GLB、glTF、OBJ、FBX、Blend、DAE、STL 也均未在原包中出现。关键词之外，进一步人工核对了以下容易混淆的外观。

| v0 识别项 | 静态核查依据 | 处理 |
| --- | --- | --- |
| manta / Manta R-2 | flightRoster.ts、lobbyExhibit.ts、render/models_air.ts 中 manta 与 museumStudies | v0 虚构调查飞翼，以连续翼面为主。保留原样 |
| b2、b21 | heavyCatalog.ts 与 render/heavyWest.ts 中 tailless 的两个分支 | 无尾飞翼外形。保留原样 |
| yf23 | ext/coldwar/specs.js、flightRoster.ts | 已有单独外形。保留原样 |
| j35 → carrier35 | flightRoster.ts、render/models_air.ts 中 shapeStudies | 名录键与造型键不同。两者均排除 |
| f22、f35、j20、su35、kestrel、ternjet | render/models_air.ts 中 SPECS、shapeStudies、originalTrainers | 保留既有造型及派生项 |
| f11f1 / F11F-1 Tiger | ext/newjets/us22.js | 历史机型的前缀碰巧与组号类似。排除 |

新外观有两处贯穿的三角形负空间、后掠的弧带、外翻的双折脊和三瓣尖尾。开口的内壁有独立几何，卸下颜色仍能分辨。没有发现完整对应外观，故新增一件。未改已有型号，未借用任何旧模或 A、E 组文件。此核查基于可见名录和外观定义，未穷举动态运行时组合。

`inventory.json` 保存路径、查重词、外观键和字面量示例。名录中的键会重叠，动态名称可能为空，不能将各列表长度相加作为独立机型数。可用 Python 3 执行 `python3 audit_v0.py /path/to/Wings-of-Peace-Merged-Source.zip` 复核。脚本只读取散列匹配的 ZIP，向标准输出写 JSON。

## GitHub 先行检索

检索词包括 `sci-fi glider CC0`、`ring wing spaceship 3D CC0`、`futuristic glider 3d model`、`spaceship models cc0`、`quaternius spaceships`、`cc0 spaceship`。范围限定为可改作的虚构外形与公开授权美术资源。未使用游戏拆包或现实机型资料。以下候选均未导入。

| 候选及作者 | 固定提交和许可依据 | 义务与取舍 |
| --- | --- | --- |
| Ultimate Spaceships Pack，模型 Quaternius，Godot 转换仓库 Malcolmnixon | [README](https://github.com/Malcolmnixon/Quaternius-Ultimate-Spaceships-Pack/blob/f2782cc8c7964fc38223bfb5d13fb33d85e7dd09/README.md) · [CC0 1.0](https://github.com/Malcolmnixon/Quaternius-Ultimate-Spaceships-Pack/blob/f2782cc8c7964fc38223bfb5d13fb33d85e7dd09/LICENSE) · [作者原页](https://quaternius.com/packs/ultimatespaceships.html) | CC0 允许修改，无强制署名。核看[固定版预览](https://github.com/Malcolmnixon/Quaternius-Ultimate-Spaceships-Pack/blob/f2782cc8c7964fc38223bfb5d13fb33d85e7dd09/img/screenshot.png)后，展示的舱块和圆柱式太空船与所需连贯双弧带形态不合，未采用 |
| 同套原作的另一转换仓库 yolanother，原模型 Quaternius | [README](https://github.com/yolanother/QuaterniusUltimateSpaceships/blob/c005a95cd2166989a3a8a115e2f401d69fab580e/README.md) · [原作 CC0](https://quaternius.com/packs/ultimatespaceships.html) | 原作无强制署名。此固定提交根目录 LICENSE 请求返回 404，附加改动授权未核实。与上一套同源，排除 |
| Shipyard，exoticspices / Shipyard contributors | [README](https://github.com/exoticspices/shipyard/blob/5d9c3b8d73106fd677e29d2f1016d325e4c670a0/README.md) · [工具 MIT](https://github.com/exoticspices/shipyard/blob/5d9c3b8d73106fd677e29d2f1016d325e4c670a0/LICENSE) | 文档称输出 CC0，无强制署名。工具代码若再分发须保留版权与许可声明。该项目以通用太空船生成器为主，未发现指定形态的现成资产。仅查文档，未运行 |
| six-axis-flight，Carter David Long / Scaffold Games，GraySun2 仓库 | [README](https://github.com/GraySun2/six-axis-flight/blob/88458078b3d1f838eee31c31d5f8871d89036da6/README.md) | 文档注明代码 CC0，无强制署名。检索误中软件项目，排除，无美术素材引入 |

## 实际使用

外壳网格、装饰纹样、材质、预览程序及着色器均为本组为「和平之翼」新作。可在本项目内直接使用、修改、整合这些新增内容。没有随包的第三方模型、贴图、字体、音频或程序库，也无第三方美术资产的署名或相同方式共享要求。未变更原项目授权。

独立验证使用 Blender、Chromium 与本地缓存的 [Three.js 0.186.1](https://www.npmjs.com/package/three/v/0.186.1)（Three.js authors，MIT）。Three.js 归档与原包 package-lock.json 的 SHA-512 一致，校验值为 `sha512-blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA==`。工具未随包分发。若以后分发 Three.js，应保留其版权和许可声明。
