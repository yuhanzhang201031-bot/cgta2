# F37 · 许可和出处

先查 GitHub，限可使用和修改、有对应许可证的公开源码。未用游戏拆包、网图、第三方录屏、音乐、字体文件或商业素材。所有采用的来源均为生成式美术或渲染源码。下列声明随包保留，转发或抽取 weather.js 时也应一并附带。未重新许可 v0 或用户项目。

实际检索词（GitHub repositories）

- `threejs weather rain fog snow license:mit`
- `volumetric cloud three.js license:mit`
- `snowfall canvas license:mit`
- `procedural clouds noise javascript license:mit`
- `snowflake svg license:mit`
- `valley fog threejs license:mit`
- `rain curtain ripple canvas license:mit`
- `cloud gltf cc0 weather`
- `snowflake generator javascript license:mit`
- `low poly clouds glb license:mit`

另直接核对 josephg/noisejs。仓库内检索 snowflake 和 splash。以下是进入文件级核验的候选。检索到的通用云体方案偏向整套 WebGL 场景，没有找到可直接分层插入的山口云体和局部斜雨幕，因此补作这两部分的密度、明暗和遮罩。雨圈、局部雾带和冰晶采用下列许可实现改编。其余多层合成、动画、LOD、预览和测试为本次编写。

## 1. josephg/noisejs

Joseph Gentle（原版算法 Stefan Gustavson，优化 Peter Eastman） · ISC

采用。截取二维 simplex、梯度及排列初始化，改成实例私有工厂，去除全局写入及未用算法，用于云团光影、雨幕、雾带与预览底景。所有副本保留版权与许可声明。

- 固定提交 `9c53d7faed1c1a1d4c0927b238ff3def7bb8803b`
- [perlin.js](https://github.com/josephg/noisejs/blob/9c53d7faed1c1a1d4c0927b238ff3def7bb8803b/perlin.js)
- [LICENSE](https://github.com/josephg/noisejs/blob/9c53d7faed1c1a1d4c0927b238ff3def7bb8803b/LICENSE)

```text
ISC License

Copyright (c) 2013, Joseph Gentle

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE
OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
```

## 2. coderbyheart/snowflake

Markus Tacker · MIT

采用。将 SnowflakeSVG / BranchPath 的六向主枝、芯环、对称侧枝和尖端改为 Canvas 路径，制作多种晶形。未引入前端框架、页面和随机种子处理。所有副本或实质部分保留版权与许可声明。

- 固定提交 `87cf3816212627dce43b3b28b36e77c4bc63115a`
- [src/snowflake.tsx](https://github.com/coderbyheart/snowflake/blob/87cf3816212627dce43b3b28b36e77c4bc63115a/src/snowflake.tsx)
- [LICENSE](https://github.com/coderbyheart/snowflake/blob/87cf3816212627dce43b3b28b36e77c4bc63115a/LICENSE)

```text
MIT License

Copyright (c) 2022 Markus Tacker <m@coderbyheart.com> | https://coderbyheart.com

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 3. Ashwyn28/weather-effects

Ashwyn Annauth · MIT

采用。取 drawVeil 雾带位置的正弦摆动、drawSplash 扩散椭圆和衰减，改成近远分层、纹理雾、透视雨圈及水珠。未引入 DOM 挂接、系统气象、模拟逻辑、渲染器或素材包。所有副本或实质部分保留版权与许可声明。

- 固定提交 `01630c9979d8c591732d99da63137ac8e4a48440`
- [src/canvas-renderer.ts](https://github.com/Ashwyn28/weather-effects/blob/01630c9979d8c591732d99da63137ac8e4a48440/src/canvas-renderer.ts)
- [LICENSE](https://github.com/Ashwyn28/weather-effects/blob/01630c9979d8c591732d99da63137ac8e4a48440/LICENSE)

```text
MIT License

Copyright (c) 2026 Ashwyn Annauth

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 4. leoawen/volumetric-clouds

Leonardo Soares Gonçalves · MIT

仅调查。以 Three.js 体渲染和后处理为主，无法作为离线 Canvas 独立透明画层直接使用。如采用，须保留版权与许可。

- 固定提交 `9d6dacc37be7c7b208fdd804fca8477bc98de78c`
- [README.md](https://github.com/leoawen/volumetric-clouds/blob/9d6dacc37be7c7b208fdd804fca8477bc98de78c/README.md)
- [LICENSE](https://github.com/leoawen/volumetric-clouds/blob/9d6dacc37be7c7b208fdd804fca8477bc98de78c/LICENSE)

## 5. frmlinn/clouds-sim

frmlinn · MIT

仅调查。多通道 WebGL、体纹理烘焙与 F37 的分层绘制接口不同。如采用，须保留版权与许可。

- 固定提交 `03e8d02150effcf02465d3f5a6c3b211920b0033`
- [README.md](https://github.com/frmlinn/clouds-sim/blob/03e8d02150effcf02465d3f5a6c3b211920b0033/README.md)
- [LICENSE](https://github.com/frmlinn/clouds-sim/blob/03e8d02150effcf02465d3f5a6c3b211920b0033/LICENSE)

## 6. sebastianvasquezechavarria1234/terrain-fog-three.js

Sebastian Vasquez · MIT

仅调查。整套 WebGPU 山谷场景带独立植被和地形，范围超出 F37。如采用，须保留版权与许可。

- 固定提交 `dd883df4478982cf8b9cc3226adccd7e652c1959`
- [README.md](https://github.com/sebastianvasquezechavarria1234/terrain-fog-three.js/blob/dd883df4478982cf8b9cc3226adccd7e652c1959/README.md)
- [LICENSE](https://github.com/sebastianvasquezechavarria1234/terrain-fog-three.js/blob/dd883df4478982cf8b9cc3226adccd7e652c1959/LICENSE)

## 7. cahilfoley/react-snowfall

Cahil Foley · MIT

仅调查。React UI 组件。选用可提取的雪晶几何，避免引入框架。如采用，须保留版权与许可。

- 固定提交 `4429679bbee1b9ae9eb13c96c33837d12e3c9311`
- [README.md](https://github.com/cahilfoley/react-snowfall/blob/4429679bbee1b9ae9eb13c96c33837d12e3c9311/README.md)
- [LICENSE](https://github.com/cahilfoley/react-snowfall/blob/4429679bbee1b9ae9eb13c96c33837d12e3c9311/LICENSE)

## 8. uelser/svgflake

uelser · MIT

仅调查。面向手绘贴纸和切割，选用上列可编程的冰晶分枝。如采用，须保留版权与许可。

- 固定提交 `fd6b649ff585cccfd0f9e91c3689eeee8de9a804`
- [README.md](https://github.com/uelser/svgflake/blob/fd6b649ff585cccfd0f9e91c3689eeee8de9a804/README.md)
- [LICENSE](https://github.com/uelser/svgflake/blob/fd6b649ff585cccfd0f9e91c3689eeee8de9a804/LICENSE)

