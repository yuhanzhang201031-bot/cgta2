# F26 来源与许可

## GitHub 优先筛选

开工前通过 GitHub 仓库检索逐舰查找，先用表中词组加 `3d model`，再用舰名词组单独检索。另对 github.com 做网页检索，使用舰名和 `battleship`、`3d`、`model`、`glb`、`gltf`、`obj`、`blend`、`Blender`、`license` 的组合。采用标准为对应舰型、可识别作者、明确允许使用和修改、来源可追溯且非游戏拆包，仅含适合静态外观的素材。

| 外观 | GitHub 查询入口 | 筛选情况 | 采用的外部资产、作者、固定提交、授权与附加义务 |
|---|---|---|---|
| 米纳斯吉拉斯 | [Minas Geraes](https://github.com/search?q=Minas+Geraes+3d+model&type=repositories)，Minas Gerais battleship | 3D 组合词无返回，改拼写未确认可用模型 | 均无，本组自制 |
| 丹东 | [Danton battleship](https://github.com/search?q=Danton+battleship+3d+model&type=repositories) | 3D 组合词无返回 | 均无，本组自制 |
| 联合力量 | [Viribus Unitis](https://github.com/search?q=Viribus+Unitis+3d+model&type=repositories)，Tegetthoff ship | 组合词无返回，短词返回同名项目、UI 工具和图书，未确认可用船模 | 均无，本组自制 |
| 内华达 | [USS Nevada](https://github.com/search?q=USS+Nevada+3d+model&type=repositories) | 3D 组合词无返回 | 均无，本组自制 |
| 扶桑 | [Fuso battleship](https://github.com/search?q=Fuso+battleship+3d+model&type=repositories) | 组合词无返回，Fuso 网页命中时区工具、同名车辆等 | 均无，本组自制 |
| 纳尔逊 | [HMS Nelson](https://github.com/search?q=HMS+Nelson+3d+model&type=repositories) | 3D 组合词无返回 | 均无，本组自制 |

通用检索 `dreadnought 3d assets`、`battleship gltf assets` 未确认可用素材。`battleship blender model` 返回 [animagus32 的 Yamato 项目](https://github.com/animagus32/ww2-fleet-yamato)，与目标舰型不符且大和已在 v0 内，直接排除。未下载该仓库，未使用其内容。检索结果仅代表本次搜索可核查的范围。

## 图像参考

下列公开图片和馆藏页仅作舰名与大轮廓核对。甲板、漆层、装饰和预览海面均以程序绘制。未复制、描摹、贴用或分发参考照片，未使用第三方网格、图包、音频或游戏拆包。图片作者及权利以各馆藏页为准，链接不授予照片再利用权。

- [米纳斯吉拉斯的早期照片，Wikimedia Commons](https://commons.wikimedia.org/wiki/File:E_Minas_Geraes_1910_altered.jpg) 与 [巴西舰船资料照片](https://www.naval.com.br/ngb/M/M064/M064.htm)
- [法国文化部的丹东号历史记录](https://archeologie.culture.gouv.fr/archeologie1418/en/danton-1917-symbolic-wreck-great-war) 与 [丹东级照片](https://www.laroyale-modelisme.net/t29014-france-cuirasses-classe-danton)
- [联合力量号，NHHC NH 87201](https://www.history.navy.mil/our-collections/photography/numerical-list-of-images/nhhc-series/nh-series/NH-87000/NH-87201.html)
- [内华达号，NHHC NH 2224](https://www.history.navy.mil/our-collections/photography/numerical-list-of-images/nhhc-series/nh-series/NH-02000/NH-2224.html)
- [扶桑与山城号照片，Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Fuso_and_Yamashiro.jpg) 与 [扶桑号三十年代侧影](https://alex-mandel.livejournal.com/635985.html)
- [纳尔逊号，NHHC NH 57844](https://www.history.navy.mil/our-collections/photography/numerical-list-of-images/nhhc-series/nh-series/NH-57000/NH-57844.html)

## 直接依赖

- Three.js 0.186.1，由 three.js authors 编写。v0 锁定版本同 [npm 版本元数据](https://registry.npmjs.org/three/0.186.1) 的完整性字段匹配。gitHead 为 [9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8](https://github.com/mrdoob/three.js/commit/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8)。[上游许可证](https://github.com/mrdoob/three.js/blob/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8/LICENSE) 为 MIT。若分发库的副本或实质部分，保留完整版权与授权声明，见 [原文](THREE-LICENSE.txt)。本包只导入已安装依赖，不捆绑库。
- Python 标准库用于本机预览。Python Playwright 和 Chromium 仅用于复验。系统字体由浏览器选择。以上工具、浏览器和字体均未随包分发。
- 新增六舰几何、程序材质和专用页面由 F26 在此任务中自制，未引用外部模型代码。无第三方模型提交号或附加义务。本说明不变更用户工程的授权条件。
