# F24 · 来源、许可与取舍

2026-12-26 先做 v0 静态排重，再检索 GitHub 仓库和文件索引，辅以 site:github.com 搜索。只接受来源可追溯、明确允许使用及修改、非拆包且适合纯外观展示的独立模型。以下检索有限，结论限于本次可见结果。

## 实际采用

| 内容 | 作者或来源 | 许可与附加义务 | 网址与固定版本 |
| --- | --- | --- | --- |
| 出云静态外壳、图案与近远两档 | F24 本次原创 | 未使用第三方模型、贴图、字体或材质。无相应外部署名义务。本交付未单独授予开源许可证。 | 本包 index.js、hulls.js、geometry.js。无上游提交。 |
| 伊丽莎白女王静态外壳、图案与近远两档 | F24 本次原创 | 同上。 | 同目录，完整性见包内 SHA256SUMS。无上游提交。 |
| 地平线级静态外壳、图案与近远两档 | F24 本次原创 | 同上。 | 同目录，完整性见包内 SHA256SUMS。无上游提交。 |
| 展示用海面、灯光、界面 | F24 本次原创 | 无外部美术资源。页面文字用本机系统字体，无字体文件分发。 | preview.html 与 preview.js。无上游提交。 |
| 既有渲染依赖 three 0.186.1 | three.js authors，2010–2026 | MIT。再分发该库或实质性部分需保留版权和许可声明。项目原有依赖由本地解析，未打包库代码。附 v0 的 licenses/three.txt，内容原样保留在 THREE-LICENSE.txt。 | [仓库固定提交](https://github.com/mrdoob/three.js/commit/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8)，r186。使用 v0 package-lock.json 锁定的 [npm 发行包](https://registry.npmjs.org/three/-/three-0.186.1.tgz)。 |

v0 对应 three 的 npm 完整性值为 `sha512-blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA==`。本机验证时使用已有同版依赖。浏览器、Python、Playwright 和 TypeScript 属于验证工具，未随包分发。

## 检索记录与未采用项

下列条目全部未采用。链接用于复核检索结果。仓库账号仅表示结果出处，未认证的模型作者、权限和附加条件均标为无法核实，不视作可复用授权。未取得或运行外部生成器、游戏资产、军事程序或模型文件。

### 出云

检索词包括 `"Izumo" "ship" 3D model`、`"Izumo" DDH-183`、`"izumo.glb"`、`"izumo.obj"`、`"DDH_183.glb"`、`"DDH-183" ".blend"`、`"JS Izumo" .gltf`、`"Izumo" carrier "CC-BY" .glb`。

- [castaingts-sudo 的资产目录](https://github.com/castaingts-sudo/taller-de-letras-assets/blob/2e4972a4fbe17183e7f311671620ac7c396c781b/catalogo3d.json) 指向 platinum_izumo，未见目标舰型的外观证明。模型作者与授权未核实。
- [SEST-HOBBY 的游戏模组目录](https://github.com/SEST-HOBBY/Seapower-mods/tree/7c4e775307bb0cabc22515780752daa55177257b) 命中配置引用。未能证实独立建模来源和可修改许可，排除。下方地平线级的 Doria 关联命中同样排除。

### 伊丽莎白女王

检索词包括 `"HMS Queen Elizabeth" 3D model`、`"HMS Queen Elizabeth" carrier`、`"HMS Queen Elizabeth" ".gltf"`、`"queen_elizabeth.glb"`、`"queen_elizabeth.obj"`、`"HMS Queen Elizabeth" "CC BY" .glb`、`"queen-elizabeth.glb" "carrier"`。

- [fzlzjerry 的资源清单](https://github.com/fzlzjerry/flight-simulator/blob/5681e29e4f054c246da3ac2ed185b68e8b26cd57/ASSETS.md) 将 R08 条目标为 Modern Warships 拆包，列名 MirzaArrafiERV_45。权利链不满足要求，排除。
- [site815 的同名清单](https://github.com/site815/WNT1922/blob/8552fe09fe02eb89b6a96471ab5e78fb93313673/assets/models/ships/gbr/queen_elizabeth.source.json) 指向 1912 年项和旧式同名舰。与目标现代航母不符，未进一步核实模型许可。
- 两艘航母还命中 [heshamhabib 的索引](https://github.com/heshamhabib/rapx/tree/37cc3fbc37ce93e2141c21ad4123a25a21ab34bc) 及 [GaeainCloud 的条目](https://github.com/GaeainCloud/LaViCDocs/tree/fbb3f70bf8b12a9258f5c3a87bfdda908be0cab1)。仅发现索引或脚本命中，未核实独立外壳的原作者、授权与附加义务。

### 地平线级

检索词包括 `"Horizon class" frigate 3D`、`"Orizzonte" nave 3D`、`"Horizon class" "frigate" .glb`、`"forbin.glb"`、`"forbin.obj"`、`"D620.glb"`、`"doria.obj"`、`"Andrea Doria" "frigate" gltf`、`"orizzonte.gltf"`。结果为空、无关条目、名称片段或模组引用。未核实可复用外壳、原作者及修改授权。

三项均采用自制轮廓和静态装饰。没有使用检索结果中的顶点、图片、着色器、程序或贴图。
