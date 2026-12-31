# D11 · 2026-12-27 · 海岸和天空用图

本批采用 Poly Haven 发布的两份 CC0 1.0 素材。GitHub 仓库是 zuujis-cc0 的镜像。两项均允许商业使用和修改。下载只取下列提交中的单个 1K 文件，已按各仓库 MANIFEST.tsv 中的 SHA-256 校验。源文件不随客户端重复分发。

原站许可 https://polyhaven.com/license
CC0 1.0 通用公共领域贡献声明 https://creativecommons.org/publicdomain/zero/1.0/
法律文本 https://creativecommons.org/publicdomain/zero/1.0/legalcode

## Kloofendal 48d Partly Cloudy (Pure Sky)

作者 Greg Zaal、Jarod Guest
原作 https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky
许可证 CC0 1.0
固定提交 fe4e7f18f2f4f589354a9b83a7ac3ba3b9495d6d
镜像 https://github.com/zuujis-cc0/polyhaven-hdris-pure-skies/blob/fe4e7f18f2f4f589354a9b83a7ac3ba3b9495d6d/kloofendal_48d_partly_cloudy_puresky/kloofendal_48d_partly_cloudy_puresky_1k.hdr
作者与许可记录 https://github.com/zuujis-cc0/polyhaven-hdris-pure-skies/blob/fe4e7f18f2f4f589354a9b83a7ac3ba3b9495d6d/README.md
完整性记录 https://github.com/zuujis-cc0/polyhaven-hdris-pure-skies/blob/fe4e7f18f2f4f589354a9b83a7ac3ba3b9495d6d/MANIFEST.tsv
原件 SHA-256 `fd94c84997b8a3c353b62c2125a9b44e19509956986a126e472684432a02d798`
使用 Three.js HDRLoader 读取 1024×512 线性光 HDR。取上半球第 124 至 251 行，依每行的红蓝比和亮度提取单色云层密度，去除地平线与太阳。渲染时按时段、天气和视角混色。输出 cloud-1024.webp 和 cloud-512.webp。

## Damp Sand

作者 eye-candy.xyz
原作 https://polyhaven.com/a/damp_sand
许可证 CC0 1.0
固定提交 66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0
镜像 https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/damp_sand/1k/damp_sand_diff_1k.jpg
作者与许可记录 https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/README.md
完整性记录 https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/blob/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0/MANIFEST.tsv
原件 SHA-256 `3b26e6033205d4c774bb8c48bda8081b5a369e01ac701a0dcaa7ddc1f484f1de`
由原始漫反射 JPG 制作 1024 和 512 两档 sRGB WebP，保留纹理细节。渲染时按表面类型、地面高度和距相机距离混入沙滩颗粒和水膜光泽。输出 sand-1024.webp 和 sand-512.webp。

## GitHub 仓库检索记录

1. `polyhaven-hdris-pure-skies` — 选用实拍云层密度
   https://github.com/zuujis-cc0/polyhaven-hdris-pure-skies/tree/fe4e7f18f2f4f589354a9b83a7ac3ba3b9495d6d

2. `polyhaven-hdris-coast-and-water` — 海岸全景含地面，未取用
   https://github.com/zuujis-cc0/polyhaven-hdris-coast-and-water/tree/5fa7ce58a6136e4229c99316ef89a8fe56ee53b4

3. `polyhaven-hdris-mountains-and-hills` — 山地全景带有地形轮廓，未取用
   https://github.com/zuujis-cc0/polyhaven-hdris-mountains-and-hills/tree/09b59729e3a93bd236ceb565bec7d80370f244b7

4. `polyhaven-hdris-desert-and-arid` — 沙漠地貌全景，未取用
   https://github.com/zuujis-cc0/polyhaven-hdris-desert-and-arid/tree/1ae6ab2ce206d141d6b5acb82cec3e09bc198295

5. `polyhaven-textures-ground-and-terrain` — 选用湿沙漫反射贴图
   https://github.com/zuujis-cc0/polyhaven-textures-ground-and-terrain/tree/66e5a39d73bd7d1885ed74c5f93bc62cc9e568c0

6. `sea foam texture cc0` — 无命中，碎浪沿用项目已有波形和法线进行着色

7. `ocean shoreline shader license:mit` — 已有海面着色器需要与本项目高度采样配合，未引入其他项目的代码
   https://github.com/muratumutlu/ocean-shader-lab/tree/ab2600b61538776dbd81988026348050b7262ca8

8. `clouds skybox CC0` — 动漫天空与本批实拍风格不符，未取用
   https://github.com/tenlyra-ai/aiboom-anime-skyboxes-2k-cc0/tree/33b6766ee166b82915a9e72f3bf105bdd0657e17

仅第 1、5 组中的上述两项进入补丁。材质计算和接口改动基于本项目 V175M17 客户端。没有导入第三方着色器代码。

