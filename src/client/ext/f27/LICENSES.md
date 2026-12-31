# F27 素材来源与许可

## 采用项

**15 式静态展示外观**由本次 F27 任务自制。几何截面、履带外观、布包、编号与翼纹、程序迷彩、预览展台和灯光均在本组文件内生成。未引入外部模型、贴图、照片、游戏拆包、模型生成脚本或外部字体文件。外部模型的作者、固定提交和再分发义务均不适用。本组没有给项目另设公开许可证。

**渲染依赖**沿用 v0 锁定的 Three.js 0.186.1，作者为 three.js authors，npm 作者字段为 mrdoob。采用 MIT 许可。发布物若包含其代码或实质部分，需随附版权及许可声明。源码包没有内嵌 Three.js。完整许可附在文末。

- [Three.js 固定版本](https://github.com/mrdoob/three.js/tree/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8)，提交 `9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8` 来自 npm 版本元数据 gitHead。
- [npm 压缩包](https://registry.npmjs.org/three/-/three-0.186.1.tgz) 的 v0 package-lock.json 完整性值为 `sha512-blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA==`。验收时比对本机缓存，哈希一致。
- Python、Node、Chromium、Playwright 和图像编码工具均只用于本地预览或验证，未打包。

## GitHub 筛选记录

查重后只为缺失的 15 式检索。先查仓库与文件条目，再查看候选署名和许可索引。只接受型号相符、许可明确允许使用及修改、来源可追溯且无游戏拆包问题的独立外观。以下为实际查询词。

- 仓库检索使用 `"ZTQ-15" "3D model"`、`"Type 15" "low poly" tank`、`"ZTQ15" gltf`、`"VT-5" tank blender`、`"15式" 低模`。
- 文件检索使用 `"ztq15.glb"`、`"ZTQ-15.obj"`、`"type15.gltf"`、`"Type_15.blend"`、`"ztq-15.glb"`、`"ztq15.fbx"`、`"VT5.glb"`、`"ZTQ-15.blend"`、`"ztq15.obj"`、`"Type 15 light tank" "low poly"`、`"ZTQ-15" "CC BY"`、`"type_15.glb"`、`"15式轻型坦克" "低模"`。
- 另以 site:github.com 结合 ZTQ-15、ZTQ15、15式轻型坦克、Type 15 light tank、low poly、Blender model、gltf、CC0、CC-BY 等词交叉检索。检索覆盖公开索引可见条目，不保证穷尽所有仓库。

### 未采用项

1. [模型署名表](https://github.com/lizilong1993/shenji_agent/blob/2315ee3d91ed88e74f59c3baf8471f807a1b2ab2/situation3d/web/assets/models/CREDITS.md)及[许可记录](https://github.com/lizilong1993/shenji_agent/blob/2315ee3d91ed88e74f59c3baf8471f807a1b2ab2/situation3d/web/assets/models/licenses.json)所在提交为 `2315ee3d91ed88e74f59c3baf8471f807a1b2ab2`。文件 type_ztq15.glb 标注作者 philano，许可写作 CC Attribution，版本未载，原作链接为空。该署名方式涉及作者和来源标注，无法据此核实完整义务。条目明确写明是缩放的 Type 99，不能作为新轮廓。未取用。
2. [照片索引](https://github.com/arr0nj4y/Military-Vehicles/blob/377c49176c40b81c4ebe8c3162334e275da0d2f3/public/vehicles/CREDITS.md)所在提交为 `377c49176c40b81c4ebe8c3162334e275da0d2f3`。ZTQ-15 项列出由 emperornie 拍摄的 VT-5 图片，标注 CC BY-SA 2.0，涉及署名和改编同许可。仅为照片条目，未下载或采用。
3. [装饰目录](https://github.com/pwhoae/Artbank/blob/7ff0b213a4cdb6873151f9b4274dc56bb1709d69/godot/%E5%A0%B4%E6%99%AF%E8%A3%9D%E9%A3%BE/readme.txt)所在提交为 `7ff0b213a4cdb6873151f9b4274dc56bb1709d69`。VT5.glb 仅命中 J-Toastie 的窗帘文件随机后缀，目录行未给许可，无关且未取用。

本轮没有筛出通过上述条件的外观。三项均未进入作品，与入包内容之间没有第三方模型授权关系。

## Three.js 原始许可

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

