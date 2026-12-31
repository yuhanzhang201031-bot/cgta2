# 来源与许可

## 模型与美术

作者为本轮和平之翼 Dot G2。独立喷口、近远景预览机、装饰图形、虚构座舱与试飞场均以 tools/build-f15.mjs 及本包客户端源码程序化构建。自制资产无上游 Git 提交；本轮未导入其他游戏模型、GPL 包、照片贴图或第三方美术。原项目的标识、外观配准坐标与菜单节选来自用户提供的 V175M7 Source.zip，原权利归属沿用项目约定。

在开始建模前检索了 GitHub 仓库和 GitHub 网页，包含以下搜索词。

- F-15 Eagle glb glTF CC0 MIT
- F15 Eagle 3d model blender
- f15 nozzle gltf
- site:github.com "F-15" "glb" Eagle 3D aircraft licensed CC-BY CC0
- site:github.com F15 Eagle nozzle 3D art model blender license MIT
- site:github.com "F-15" "nozzle" 3D model Eagle license CC-BY blender airplane low poly
- site:github.com F15EX Eagle .glb 3D CC0 jet art models

结果有其他整机游戏项目及建模研究，未找到满足本轮授权、可独立使用且可修改的适配喷口美术。未从这些项目取用文件。外观照片仅用于观察轮廓和明暗，链接见对照图包。

## 渲染依赖

Three.js 作者为 three.js authors，MIT。本地运行依赖与原版锁文件一致，为 npm three 0.186.1。自测页内嵌 Three.js 及 GLTFLoader，原始许可全文随包附在「许可/three-LICENSE.txt」。上游 r186 许可文件的固定提交链接仅用于核对许可证，实际运行包由下列 npm 版本与校验值固定。

- https://github.com/mrdoob/three.js/blob/9b4a2ac29c63ccb43fd51c5661f2f873ac2c39b8/LICENSE
- https://registry.npmjs.org/three/-/three-0.186.1.tgz
- sha512-blFeqb49wRCSGUGj7gtpfnSGHy2lwDk94RhUmS1c/hTby70kvChbWpkJ4Pm1390LqzzvTmzgXKHPEafJwCb8jA==

构建与复测在隔离目录使用本机已缓存并校验的 esbuild、Playwright Core 和本机 Chrome。工具本体及浏览器用户资料未打包。
