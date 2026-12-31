# F9 · 查重与许可记录

## 唯一基线

用户指定的 `Wings-of-Peace-Merged-Source.zip`，v0，21,972,211 字节，974 个文件，44 个目录。整包 SHA-256 核验一致。

`106040110a1c3c3191ff5e7fb24bd0d847d3328e7973884f70773a0949b2c990`

只读查看 ZIP 内路径、外观名录、相关名称、别名及几何声明。未导入或执行包内程序。检索范围为 974 个路径及 56 个相关条目，清单存于 evidence.json。重点为 `src/client/render/models_air.ts`、`airStudyMesh.ts`、`galleryCabinSpecs.ts`、`src/client/ext/coldwar/specs.js`、`ext/newjets` 外观表、外观目录、展览文件名与多语言名称。基线内未发现独立的 OBJ、GLB 或 glTF 路径。

| 目标与查找词 | 近似项及排除依据 | 决定 |
|---|---|---|
| F-16XL、F16XL、F-16 XL、SCAMP、NASA 848/849、折线三角翼 | F16、f16a/b/c/d、falconEarly、kestrel 使用常规主翼和独立后平尾。没有检出相同的宽大折线翼与机尾外形。 | 新建 f16xl |
| YF-17、YF17、F-17、Cobra、眼镜蛇、コブラ、Northrop P-530/P-600 | F18、fa18e、ternjet 也有外倾双尾，但肩线、翼面和后部外轮廓不同。Cobra 的本地化命中属于动作名称，另有内嵌数据的偶然字符匹配。 | 新建 yf17 |
| X-29、X29A、Grumman 712、前掠、forward-swept | su47 也有前掠翼，但有双垂尾及独立后平尾。未检出同一单垂尾前掠外观。 | 新建 x29 |
| X-31、X31A、Rockwell、MBB X-31、EFM | j10c、gripen、typhoon、rafale 等亦有前翼，未检出短前翼、肩线、切尖主翼和高垂尾的相同组合。 | 新建 x31 |

以上判断适用于指定 v0。没有用相似项顶替原型，也没有对未登记的任意二进制内容作穷尽性相似度判定。A/E 及其他候选包均不作为素材。

## GitHub 检索与筛选

先用 GitHub 仓库和文件检索，再以站点限定检索补查，查询原文记录如下。检查以授权明确、独立外观、可使用修改及非游戏拆包为条件。结果中的程序、飞行资料和硬件内容均不采用。

```text
"F-16XL" 3d model
"YF-17" 3d model
"X-29" Grumman 3d
"X-31" Rockwell 3d
F16XL.glb
YF17.glb
Grumman X29.obj
Rockwell X31.obj
"F-16XL"
"YF-17" Cobra
"X-29" Grumman
"X-31" Rockwell
"F-16XL" blender
"YF-17" blender
"X-29" Grumman model
"X-31" Rockwell model
site:github.com ("F-16XL" OR "F16XL") ("3d model" OR "blender" OR ".obj" OR ".glb") model license
site:github.com ("YF-17" OR "YF17") Cobra ("3d model" OR "blender" OR ".obj" OR ".glb") license
site:github.com ("X-29" OR "X29") Grumman ("3d model" OR "blender" OR ".obj" OR ".glb") license
site:github.com ("X-31" OR "X31") Rockwell ("3d model" OR "blender" OR ".obj" OR ".glb") license
```

| 目标 | 未采用的候选与固定版本 | 作者及许可核查 | 排除理由与附加义务 |
|---|---|---|---|
| F-16XL | [NanoTX-F16XL](https://github.com/sophonndara421-cpu/NanoTX-F16XL/tree/0e567b1e81dcdb36373bc3070d3c17b8d5426d63) | 仓库账户 sophonndara421-cpu，外观作者及许可未确认 | 同名控制器项目，不是可用外壳。未采用，无转授权。 |
| YF-17 | [FGMEMBERS/YF-17 的 LICENCE.txt](https://github.com/FGMEMBERS/YF-17/blob/332761dc62149ed320908109823e867df5066336/LICENCE.txt) | MEXFG 的版权人为 Isaias V. Prestes，2010，GPL-3.0-or-later。许可说明指向 XML 框架。 | 无法确认独立外壳和贴图的作者及授权范围。GPL 软件若再分发须按适用条款保留声明、附许可、标明变更并履行对应源码义务。没有采用。 |
| X-29 | [AVIONIX](https://github.com/gladir/AVIONIX/tree/8cec1236b70b7dada00b853dd57b2845fd17ed89) 与 [OS2-0](https://github.com/gladir/OS2-0/tree/6f4c6d5fc065c44112c56c1e86570f06d1b86388) | 仓库 LICENSE 为 MIT，Sylvain Maltais，分别为 2022、2021。 | 匹配的是 FLT 条目，未确认有可独立使用的美术网格。MIT 的版权和许可声明保留义务仅适用于采用相应内容的情形。未采用。 |
| X-31 | 未定位到符合条件的可修改外壳 | 无已核实的素材作者、许可、固定提交或附加义务 | 搜索结果多为同名记录、文本及索引，未采用。 |

以上固定链接用于说明筛选过程，不是本包引用的模型。未取得或执行这些仓库的模拟程序。检索有覆盖范围，不能据此断言全网不存在可用素材。

## 实际使用

四个模型的形体、涂装、字标、预览页和渲染器由本次 F9 任务独立编写。第三方网格、贴图、图标、外部字体文件及拆包资产数量均为 0。对应的外部作者、许可证、URL、提交和附加义务均不适用。未为项目擅自指定新的开放许可。

独立验证调用本机已有的 [Three.js](https://github.com/mrdoob/three.js) npm 版本 0.186.1，MIT，Three.js Authors。它只用于验证适配器，不随源码或图包分发。若下游另行分发 Three.js，请保留其版权和许可文本。
