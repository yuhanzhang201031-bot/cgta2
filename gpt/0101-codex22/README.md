# 静态美术与通用界面源码

这里有 11 组独立示例，含 35 份程序、页面及样式源码和 3 份云形参数。可以先打开 [折页图标与排版](V15-0101-static-art/V15-0101-static-art/index.html)，查看图标检索、下载和六级文字样式。它使用系统字体，可直接在现代浏览器中打开。

## 目录与复现

每组外层目录采用原压缩包去掉 `.zip` 的名称，内层保留压缩包中的原相对路径。两层同名的目录对应这两个层级。下面的命令均以所在组的**内层目录**为工作目录。渲染器会在当前目录或脚本旁写出文件，部分步骤会覆盖同名结果，宜在工作副本中生成。

表中 Python 为 Python 3。Blender 示例按 4.3.2 编写，在独立后台场景下调用 Blender 自带的 Python。使用以下命令格式运行表中标注为 Blender 的脚本，将最后一个文件名替换为对应脚本。

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P render.py
```

| 组别 | 文件与功能 | 操作及额外依赖 |
| --- | --- | --- |
| [V01 风过云肩](V01-0101-static-art/V01-0101-static-art/) | `sky.cpp` 读取 `high.cloud`、`middle.cloud`、`low.cloud` 三组云形参数，`render.sh` 合成昼暮天空，`verify.py` 检查合成结果 | 依次运行 `bash render.sh` 和 `python3 -B verify.py`。需要 g++、C++17、OpenMP、ImageMagick 7、NumPy |
| [V02 干土与碎石](V02-0101-static-art/V02-0101-static-art/) | `surface.py` 生成颜色、粗糙度和法线，`render.py` 创建近远景，`measure.py` 测量重复纹理，`proof.py` 排列对照图 | 依次运行 `python3 -B surface.py`、Blender 执行 `render.py`、`python3 -B measure.py > measurements.json`、`python3 -B proof.py`。需要 NumPy、SciPy、Pillow。排版调用系统 Noto Sans CJK，可在脚本中调整系统字体目录 |
| [V04 落日水面](V04-0101-static-art/V04-0101-static-art/) | `horizon.frag` 绘制天空和反光，`render.py` 调用离屏渲染，`check.py` 验证重复纹理、亮度和无损回读 | 运行 `python3 -B render.py`。需要 Linux、Mesa EGL、OpenGL ES 3、NumPy、SciPy、支持 WebP 的 Pillow |
| [V05 暮湾](V05-0101-static-art/V05-0101-static-art/) | `render.py` 绘制并比较两组海岛天空配色 | 先运行 `python3 -B render.py`，再用 `python3 -B render.py --check` 重绘比对。需要 NumPy 和支持 WebP 的 Pillow |
| [V07 高山云雾](V07-0101-static-art/V07-0101-static-art/) | `snowpass.cpp` 生成山岭、积雪与雾层，`render.py` 编译和合成，`check.py` 校验图层 | 依次运行 `python3 -B render.py` 和 `python3 -B check.py`。需要 g++、C++17、OpenMP 和支持 WebP 的 Pillow |
| [V08 红砖与砂浆](V08-0101-static-art/V08-0101-static-art/) | `masonry.py` 生成砖面纹理，`studio.py` 设置样块和灯光，`verify.py` 检查纹理与实图 | 依次运行 `python3 -B masonry.py`、Blender 执行 `studio.py`、`python3 -B verify.py`。需要 NumPy、SciPy、Pillow |
| [V10 仓房外墙](V10-0101-static-art/V10-0101-static-art/) | `build.py` 构造两档外墙，`render.py` 渲染材质和轮廓，`verify.py` 比较几何、图像与重建结果 | 依次运行 `python3 -B build.py`、Blender 执行 `render.py`、`python3 -B verify.py --rebuild`。需要 NumPy、SciPy、Pillow |
| [V12 晨光云海](V12-0101-static-art/V12-0101-static-art/) | `light.cpp` 生成一幅静态天空或前景云层，标准输出为 8 位 RGBA 原始像素 | 用 `g++ -std=c++17 -O3 -fopenmp light.cpp -o light` 编译，再用 `./light 2560 0 > sky.rgba` 生成 2560 × 1440 天空。第二参数换成 1 生成前景云层。这里只包含静帧生成器 |
| [V14 手机信息条](V14-0101-static-art/V14-0101-static-art/) | `index.html` 是入口，`style.css` 实现响应式布局，`gallery.js` 控制三条样例和详情，`qa/measure.js` 提供浏览器 DOM 测量函数 | 用支持容器查询的浏览器打开入口。主体插图由调用者另配为 `plane.svg`。缺图时主体与插图尺寸检查受影响 |
| [V15 折页](V15-0101-static-art/V15-0101-static-art/) | `index.html` 包含 24 个图标的界面矢量标记、检索和复制逻辑，`typography.css` 提供独立文字样式，`verify.py` 比对页面和图标 | 页面可离线打开。校验需用页面下载功能导出全部图标至 `icons/`，再运行 `python3 -B verify.py`。依赖 PyGObject、GdkPixbuf、librsvg、Pillow，生成样张另需 Fontconfig 与相应系统字体 |
| [V16 版画集](V16-0101-static-art/V16-0101-static-art/) | `index.html`、`viewer.css`、`viewer.js` 实现作品浏览、加载反馈、超时与重试。测试目录下 `serve.py` 提供本机测试页，`browser.html` 验证浏览器交互，`entry.cjs` 检查入口状态，`render.cjs` 制作校样 | 准备可用的 1200 × 840 SVG 作为 `art/pine.svg`、`art/pear.svg`、`art/bloom.svg`。运行 `python3 -B tests/serve.py`，按输出地址查看页面及同一来源的 `/tests/browser.html`。命令行复测用 Node.js 和 sharp，运行 `node tests/entry.cjs` 或 `node tests/render.cjs`。缺图时正常加载与校样检查无法完成 |

## 验证边界

收录文本源和参数，页面中保留手写界面标记。独立图片、字体、模型、预生成页面、依赖包和成品均需按上表另配或生成。此轮完成 Python 编译检查、Node.js 语法检查（含两段内联脚本）、C++17 语法检查、Bash 解析、GLSL ES 片元着色器编译，以及 HTML 解析、ID 和脚本样式引用检查、CSS 括号与字符串结构检查和云形参数列检查。未运行示例、复渲或执行运行时测试。不同系统字体、图形驱动和编码器可能影响输出。

## 校验和权利说明

[SOURCES.json](SOURCES.json) 按原包与成员列出 SHA-256、相对路径和字节数。源码及参数保留归档字节。[SHA256SUMS](SHA256SUMS) 覆盖本目录除清单自身外的全部文件。在本目录执行 `sha256sum -c SHA256SUMS` 即可校验。

使用范围分别见 [原始署名与授权摘录](NOTICES.md)、[V15 署名与 MIT 许可](V15-0101-static-art/V15-0101-static-art/LICENSE.txt) 和 [V16 来源记录](V16-0101-static-art/V16-0101-static-art/SOURCES.md)。V15 的 MIT 条款只适用于该组原文件注明的可许可部分。所需工具与依赖分别遵循各自的许可。
