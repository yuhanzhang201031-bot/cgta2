# F15 · 许可、候选素材与外观参考

## 交付资产

作者为本次和平之翼 F15 制作任务中的 OpenAI Codex。八项外壳、顶点配色、线条字形、几何细节和预览代码均从空白编写。本包未包含第三方飞机网格、贴图、拆包资源、照片、字体文件、原游戏代码或三方引擎副本。每个原创项均无上游模型 URL、固定提交或外部模型署名义务。此处不替项目所有者决定公开发布许可。预览字体调用系统字体。

## 先行查找

先使用 GitHub 的仓库和文件检索，再以限定 github.com 的网页搜索交叉检查。下表中仓库查询用型号名，文件检索每项看前十个结果。网页查询另搭配 3D、model、license、blend、obj、glTF、FlightGear 等词。表中记录本次可核实的检索范围，不宣称全网无素材。

| 自制标识 | 仓库 / 文件查询 | 是否采用外部模型及原因 |
|---|---|---|
| f15-fabre | Fabre Hydravion / Fabre hydravion | 未采用。返回历史文字、数据集等，没有核实到可改的单机网格。 |
| f15-deperdussin | Deperdussin Monocoque / Deperdussin monocoque | 未采用。找到 FlightGear GPL 候选、同源名录与参考数据，详见下表。 |
| f15-benoist | Benoist XIV / Benoist XIV | 未采用。数据、索引及旧文档片段为主，没有明确许可的同型外壳。 |
| f15-junkers | Junkers F13 / Junkers F13 | 未采用。存在 GPL 来源和游戏资源条目。未导入模拟器整机或游戏包。 |
| f15-caproni | Caproni Ca.60 / Caproni Ca60 | 未采用。公开演示项目中的外来 GLB 授权链不明确。另有历史资料和 FLT 文件名匹配。 |
| f15-peyret | Peyret Tandem / Peyret tandem | 未采用。命中语料与关系数据，未确认独立授权滑翔机资产。 |
| f15-sealion | Supermarine Sea Lion II / Supermarine Sea Lion II | 未采用。命中同厂资料、文本及人名数据，未确认本型网格。 |
| f15-jabiru | Farman F.121 / Farman F.121 | 未采用。出现同名账号和文字资料。Farman IV 等异型不能替代。 |

## 可追溯候选与排除依据

以下条目均未复制到交付物。存有 GPL 文本的模拟器资产允许在相应条件下修改，整套移植涉及保留声明、说明修改、GPL 分发和对应源文件等安排。本组选择独立新画可直接随宿主整合的轻量双级外壳，避免给未明确授权更改发布条款的宿主引入衍生资产许可安排。此项为素材适配取舍。

| 来源与固定提交 | 作者及许可 | 附加义务或缺口 |
|---|---|---|
| [FGMEMBERS/Deperdussin](https://github.com/FGMEMBERS/Deperdussin/tree/625148524b24f9f021b6c247226850f30d64ae05) · 625148524b24f9f021b6c247226850f30d64ae05 | Emmanuel Baranger，README.txt 署名。[COPYING](https://github.com/FGMEMBERS/Deperdussin/blob/625148524b24f9f021b6c247226850f30d64ae05/COPYING) 为 GPL v2 文本 | 模拟器整套素材。如复用需逐项确认授权范围，保留通知与许可、说明改动、按适用 GPL 条款提供源文件。 |
| [fgx/fgx-aircraft](https://github.com/fgx/fgx-aircraft/blob/c7ebe8ca5f54a4eecc0e4e99c9a0ca4828b97c26/data/Deperdussin/Read-Me.txt) · c7ebe8ca5f54a4eecc0e4e99c9a0ca4828b97c26 | fgx 目录，署名线索指向 Emmanuel Baranger | 名录与同源说明未提供更宽松的独立外壳许可。 |
| [Stratohamburg/KnightOnAir](https://github.com/Stratohamburg/KnightOnAir/blob/132e769bb5c537cc1603d5d66d07bee55d948733/src/data/aircraft-references/deperdussin-monocoque.ts) · 132e769bb5c537cc1603d5d66d07bee55d948733 | 仓库所有者 Stratohamburg，模型作者未证实 | 命中参考数据，根 LICENSE 未找到，无法确定该型号可改网格的具体条款。 |
| [FGMEMBERS/Junkers-F13](https://github.com/FGMEMBERS/Junkers-F13/tree/bf003c90e937ec1b1634889858a11278209783d2) · bf003c90e937ec1b1634889858a11278209783d2 | 三维署名 Emmanuel Baranger，内饰 Karl Reisman。[COPYING](https://github.com/FGMEMBERS/Junkers-F13/blob/bf003c90e937ec1b1634889858a11278209783d2/COPYING) 为 GPL v2 文本 | 同上，需保留声明及相应源文件与 GPL 条件。 |
| [jamespetts/Pak128.Britain-blends](https://github.com/jamespetts/Pak128.Britain-blends/blob/5c9bc7910fb0da94e9cf3b9b05163a26fec255bb/air/Junkers-F13/Read-Me.txt) · 5c9bc7910fb0da94e9cf3b9b05163a26fec255bb | Emmanuel Baranger，另列 Karl Reisman。自述为 FlightGear 制作，GPL | 同源模型的附加分发，说明未列具体 GPL 版本，不当作独立宽松授权。 |
| [lekandigital/flight-playground](https://github.com/lekandigital/flight-playground/blob/220bd8b1042dee0339a66a9127b65212bc8d1071/README.md) · 220bd8b1042dee0339a66a9127b65212bc8d1071 | 仓库所有者 lekandigital，所供 Ca.60 GLB 原作者及修改许可未核实 | [AIRCRAFT-NOTICE](https://github.com/lekandigital/flight-playground/blob/220bd8b1042dee0339a66a9127b65212bc8d1071/AIRCRAFT-NOTICE.md) 涉及另外四项。不能将其他飞机的许可转用给此模型。 |

## 历史外观参考

只作年代和大轮廓目视参考。下列页面或影像的原权利归各来源，未将影像截入图包或转成贴图。美术比例、颜色、字样与简化细节存在演绎。

1. [Fabre · 法国航空航天博物馆](https://www.museeairespace.fr/aller-plus-haut/collections/hydro-aeroplane-fabre/) 和 [复原机照片](https://commons.wikimedia.org/wiki/File:Fabre_Canard_replica-01.JPG)
2. [Deperdussin · 法国航空航天博物馆](https://www.museeairespace.fr/aller-plus-haut/collections/deperdussin-monocoque/)
3. [Benoist · 南佛罗里达大学历史照片](https://digitalcommons.usf.edu/gandy/3349/) 和 [圣彼得堡历史博物馆](https://historystpete.org/exhibit/flight-one-gallery/)
4. [Junkers F 13 · Junkers](https://hugo.junkers.de/blog/flugzeuge/junkers-f-13/)
5. [Ca.60 · 马焦雷湖历史照片](https://commons.wikimedia.org/wiki/File%3AThe_Caproni_Ca.60_on_Lake_Maggiore%2C_1921.png)
6. [Peyret · Vintage Glider Club](https://vintagegliderclub.org/wp-content/uploads/2025/01/No-109-Summer-2003.pdf#page=10)
7. [Sea Lion II · 1922 年影像](https://commons.wikimedia.org/wiki/File%3ASupermarine_Sea_Lion_II_L%27Aerophile_October%2C1922.jpg)
8. [Farman F.121 · 1924 年影像](https://commons.wikimedia.org/wiki/File%3AFarman_F.121_Jabiru_%28F.3X%29_prototype_F-ESAR_L%27A%C3%A9ronautique_September_1924.jpg)

## 引擎

宿主及隔离预览均使用 [Three.js 0.186.1](https://registry.npmjs.org/three/0.186.1)，npm 署名 mrdoob，固定提交 [9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8)。原包 package-lock.json 的 SHA-512 已核验。本组不分发 Three.js。若单独分发引擎副本或实质部分，需保留以下[版权和许可通知](https://github.com/mrdoob/three.js/blob/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8/LICENSE)。

```text
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
